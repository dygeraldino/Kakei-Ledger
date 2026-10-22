-- Archiving for accounts and categories, plus tags for transactions.
--
-- "Delete" in the interface means archive: the row stays in place so every
-- movement keeps resolving the name it was recorded with. Archiving is an
-- update of archived_at, and a name can be recovered by creating a row with
-- the same name (the server action reactivates the original row, same id).
--
-- Tags are user-owned, normalized, and many-to-many with transactions. They
-- apply to income, expense and donation; a transfer carries no tags because
-- moving money between your own accounts is not a classified movement.

-- ============================================================================
-- archived_at
-- ============================================================================
alter table public.accounts
  add column archived_at timestamptz;

alter table public.categories
  add column archived_at timestamptz;

comment on column public.accounts.archived_at is
  'When the account was closed. Archived accounts keep naming their history; new movements cannot use them.';
comment on column public.categories.archived_at is
  'When the category was archived. Archived categories keep naming their history; new movements cannot use them.';

-- The balance view gains the flag at the end so existing consumers of the
-- first six columns are untouched. Archived accounts always carry a zero
-- balance (enforced by archive_account), so the net worth is unchanged.
create or replace view public.account_balances
with (security_invoker = true)
as
with signed_movements as (
  select t.account_id, t.owner_id,
         case when t.type = 'income' then t.amount else -t.amount end as amount
  from public.transactions t
  where t.type <> 'transfer'
  union all
  select t.account_id, t.owner_id, -t.amount
  from public.transactions t
  where t.type = 'transfer'
  union all
  select t.counterpart_account_id, t.owner_id, t.amount
  from public.transactions t
  where t.type = 'transfer'
)
select a.id as account_id,
       a.owner_id,
       a.name,
       a.kind,
       a.currency,
       coalesce(sum(m.amount), 0)::numeric(16, 2) as balance,
       a.archived_at
from public.accounts a
left join signed_movements m
  on m.account_id = a.id
 and m.owner_id = a.owner_id
group by a.id, a.owner_id, a.name, a.kind, a.currency, a.archived_at;

-- ============================================================================
-- tags
-- ============================================================================
create table public.tags (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 40),
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  -- Enables composite foreign keys that make cross-user references impossible.
  unique (id, owner_id)
);

comment on table public.tags is
  'User-owned labels that cut across categories (Madre, Bus, Taxi). Archived tags keep naming their history.';

create unique index tags_owner_name_ci
  on public.tags (owner_id, lower(name));

alter table public.tags enable row level security;

create policy tags_select_own on public.tags
  for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy tags_insert_own on public.tags
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy tags_update_own on public.tags
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy tags_delete_own on public.tags
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

-- ============================================================================
-- transaction_tags
-- ============================================================================
-- The composite FKs carry owner_id: a link can never join a transaction and a
-- tag owned by different users, even from a service_role write.
-- on delete no action on the tag side keeps a tag with history undeletable;
-- the app archives instead.
alter table public.transactions
  add constraint transactions_id_owner_key unique (id, owner_id);

create table public.transaction_tags (
  transaction_id uuid not null,
  tag_id         uuid not null,
  owner_id       uuid not null default auth.uid(),
  created_at     timestamptz not null default now(),
  primary key (transaction_id, tag_id),
  constraint transaction_tags_transaction_fk
    foreign key (transaction_id, owner_id)
    references public.transactions (id, owner_id) on delete cascade,
  constraint transaction_tags_tag_fk
    foreign key (tag_id, owner_id)
    references public.tags (id, owner_id) on delete no action
);

comment on table public.transaction_tags is
  'Many-to-many links between movements and tags. Transfers never carry tags.';

create index transaction_tags_owner_tag_idx
  on public.transaction_tags (owner_id, tag_id);

alter table public.transaction_tags enable row level security;

create policy transaction_tags_select_own on public.transaction_tags
  for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy transaction_tags_insert_own on public.transaction_tags
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy transaction_tags_update_own on public.transaction_tags
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy transaction_tags_delete_own on public.transaction_tags
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

-- Tag usage lets the management panel explain which tags are in use without
-- shipping the whole ledger to the page.
create view public.tag_usage
with (security_invoker = true)
as
select
  tt.owner_id,
  tt.tag_id,
  count(*)::integer as movements
from public.transaction_tags tt
group by tt.owner_id, tt.tag_id;

comment on view public.tag_usage is
  'Number of transactions that reference each tag.';

-- ============================================================================
-- Rules: archived rows are history, not input
-- ============================================================================
-- A movement may keep pointing at an archived account/category, but no new
-- movement can introduce one. The validators do more than read archived_at:
-- they first take FOR UPDATE on every referenced row, so a movement insert
-- and a concurrent archive serialize on those rows instead of racing past
-- each other. Without the locks, an insert whose statement snapshot predates
-- the archive would validate against stale data and both could commit. Unseen
-- rows (another user's) are left to the composite FK so the error remains a
-- referential violation (23503).
create or replace function public.validate_active_transaction_references()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Accounts are locked lowest id first (LockRows sits above the sort, so
  -- rows lock in that order): a transfer A→B and its opposite B→A then
  -- acquire their two locks in the same global order and cannot deadlock
  -- against each other.
  perform a.id
  from public.accounts a
  where a.owner_id = new.owner_id
    and a.id in (new.account_id, new.counterpart_account_id)
  order by a.id
  for update;

  if exists (
    select 1
    from public.accounts a
    where a.id = new.account_id
      and a.owner_id = new.owner_id
      and a.archived_at is not null
  ) then
    raise exception 'account is archived'
      using errcode = 'KA001';
  end if;

  if new.counterpart_account_id is not null then
    if exists (
      select 1
      from public.accounts a
      where a.id = new.counterpart_account_id
        and a.owner_id = new.owner_id
        and a.archived_at is not null
    ) then
      raise exception 'destination account is archived'
        using errcode = 'KA002';
    end if;
  end if;

  if new.category_id is not null then
    -- Single row, so no ordering concern; the lock itself is what serializes
    -- this insert against a concurrent archive of the category.
    perform 1
    from public.categories c
    where c.id = new.category_id
      and c.owner_id = new.owner_id
    for update;

    if exists (
      select 1
      from public.categories c
      where c.id = new.category_id
        and c.owner_id = new.owner_id
        and c.archived_at is not null
    ) then
      raise exception 'category is archived'
        using errcode = 'KA003';
    end if;
  end if;

  return new;
end;
$$;

create trigger transactions_validate_active_references_insert
  before insert on public.transactions
  for each row execute function public.validate_active_transaction_references();

-- A note-only edit must remain possible on a movement that points at an
-- archived row, so the update trigger only runs when a reference changes.
create trigger transactions_validate_active_references_update
  before update of account_id, counterpart_account_id, category_id
  on public.transactions
  for each row execute function public.validate_active_transaction_references();

-- New links cannot use an archived tag, and transfers cannot carry tags at
-- all. History that already points at an archived tag is left untouched.
-- The link takes FOR UPDATE on the tag row before checking archived_at, so a
-- link insert and a concurrent archive serialize instead of racing: a tag
-- cannot gain a usage right as it is being archived. create_transaction_with_tags
-- pre-locks its tags in id order because this row trigger locks one tag at a
-- time; two multi-tag movements sharing tags in opposite orders would
-- otherwise be able to deadlock against each other.
create or replace function public.validate_transaction_tag()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.transactions t
    where t.id = new.transaction_id
      and t.owner_id = new.owner_id
      and t.type = 'transfer'
  ) then
    raise exception 'transfers cannot carry tags'
      using errcode = 'KA005';
  end if;

  perform 1
  from public.tags tg
  where tg.id = new.tag_id
    and tg.owner_id = new.owner_id
  for update;

  if exists (
    select 1
    from public.tags tg
    where tg.id = new.tag_id
      and tg.owner_id = new.owner_id
      and tg.archived_at is not null
  ) then
    raise exception 'tag is archived'
      using errcode = 'KA004';
  end if;

  return new;
end;
$$;

create trigger transaction_tags_validate
  before insert on public.transaction_tags
  for each row execute function public.validate_transaction_tag();

-- Changing an existing link follows the same rules as creating it.
create trigger transaction_tags_validate_update
  before update of transaction_id, tag_id on public.transaction_tags
  for each row execute function public.validate_transaction_tag();

-- ============================================================================
-- create_transaction_with_tags
-- ============================================================================
-- A movement and its tags are one unit of work. SECURITY INVOKER keeps RLS and
-- the triggers in force; the composite FKs reject another user's tag.
-- Amounts arrive as the validated decimal string and are cast into
-- NUMERIC(16,2) here, at the database boundary: the wire format keeps every
-- digit the user typed, and no binary float intervenes on either side.
create or replace function public.create_transaction_with_tags(
  p_type text,
  p_amount text,
  p_account_id uuid,
  p_counterpart_account_id uuid default null,
  p_category_id uuid default null,
  p_occurred_on date default current_date,
  p_note text default null,
  p_tag_ids uuid[] default '{}'
)
returns public.transactions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_transaction public.transactions;
begin
  if p_type = 'transfer' and coalesce(array_length(p_tag_ids, 1), 0) > 0 then
    raise exception 'transfers cannot carry tags'
      using errcode = 'KA005';
  end if;

  -- Lock the requested tags in id order before inserting the links. The row
  -- trigger on transaction_tags takes the same lock one tag at a time, so
  -- without this pre-pass two movements sharing tags in different orders
  -- could deadlock inside the link insert. Ids that are not visible (another
  -- user's) lock nothing here and are still rejected by the composite FK.
  if coalesce(array_length(p_tag_ids, 1), 0) > 0 then
    -- Lock in id order (LockRows sits above the sort). Plain scan over the
    -- table: FOR UPDATE refuses a DISTINCT clause or a set-returning
    -- function in the target list (0A000), and a duplicated id simply locks
    -- the same row twice. Ids that are not visible (another user's) lock
    -- nothing here and are still rejected by the composite FK below.
    perform tg.id
    from public.tags tg
    where tg.owner_id = (select auth.uid())
      and tg.id = any(p_tag_ids)
    order by tg.id
    for update;
  end if;

  insert into public.transactions (
    type, amount, account_id, counterpart_account_id, category_id,
    occurred_on, note
  )
  values (
    p_type, p_amount::numeric(16, 2), p_account_id, p_counterpart_account_id,
    p_category_id, p_occurred_on, p_note
  )
  returning * into v_transaction;

  if coalesce(array_length(p_tag_ids, 1), 0) > 0 then
    insert into public.transaction_tags (transaction_id, tag_id)
    select v_transaction.id, distinct_tags.tag_id
    from (select distinct unnest(p_tag_ids) as tag_id) as distinct_tags;
  end if;

  return v_transaction;
end;
$$;

-- ============================================================================
-- archive_account
-- ============================================================================
-- Closing is a lock, then a read, then a write, in that order:
--   1. FOR UPDATE on the account row. A movement insert takes the same lock
--      in its validator, and FOR KEY SHARE through the composite FK, so an
--      in-flight movement either commits before the balance can be read, or
--      waits here and then fails because the account is closed.
--   2. Balance from a fresh snapshot, taken while holding the lock: no
--      movement can commit for this account until this function ends.
--   3. The UPDATE, only when the derived balance is exactly zero.
-- This is what keeps "closed accounts carry a zero balance" true even when
-- the close races a new movement; a balance other than zero raises KA006.
create or replace function public.archive_account(p_account_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_archived_at timestamptz;
  v_balance numeric;
begin
  select a.archived_at into v_archived_at
  from public.accounts a
  where a.id = p_account_id
    and a.owner_id = (select auth.uid())
  for update;

  if not found then
    raise exception 'account not found'
      using errcode = 'P0002';
  end if;

  if v_archived_at is not null then
    raise exception 'account is already archived'
      using errcode = 'KA007';
  end if;

  select coalesce(ab.balance, 0) into v_balance
  from public.account_balances ab
  where ab.account_id = p_account_id
    and ab.owner_id = (select auth.uid());

  if v_balance is null then
    raise exception 'account not found'
      using errcode = 'P0002';
  end if;

  if v_balance <> 0 then
    raise exception 'account balance is not zero'
      using errcode = 'KA006',
      detail = v_balance::text;
  end if;

  update public.accounts a
  set archived_at = now()
  where a.id = p_account_id
    and a.owner_id = (select auth.uid())
    and a.archived_at is null;
end;
$$;

-- ============================================================================
-- Privileges
-- ============================================================================
grant select, insert, update, delete
  on public.tags, public.transaction_tags
  to authenticated;

grant select on public.tag_usage to authenticated;

revoke all
  on public.tags, public.transaction_tags, public.tag_usage
  from anon;

revoke execute
  on function public.create_transaction_with_tags(
    text, text, uuid, uuid, uuid, date, text, uuid[]
  )
  from public, anon;
grant execute
  on function public.create_transaction_with_tags(
    text, text, uuid, uuid, uuid, date, text, uuid[]
  )
  to authenticated;

revoke execute on function public.archive_account(uuid) from public, anon;
grant execute on function public.archive_account(uuid) to authenticated;
