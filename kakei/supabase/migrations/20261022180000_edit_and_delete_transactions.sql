-- Editing and deleting movements.
--
-- Balances are derived from the ledger, so deleting a movement reverses its
-- effect automatically: an income goes back out of its account, an expense or
-- donation returns to its account, and a transfer returns to the source while
-- leaving the destination. Editing works the same way because the balance is
-- recomputed from the new row.
--
-- Two things need explicit care:
--   1. A movement and its tag links must change together, so the edit goes
--      through one function (SECURITY INVOKER, RLS still in force).
--   2. An archived account always carries a zero balance. Changing or deleting
--      a movement that touches one would leave a closed account holding money
--      that can no longer be moved, so those balance-affecting operations are
--      rejected. Metadata (date, category, note, tags) stays editable.

-- ============================================================================
-- Closed accounts keep a zero balance
-- ============================================================================
-- BEFORE UPDATE OR DELETE on transactions. The involved accounts are locked in
-- id order (same lock order as the validators and archive_account) so these
-- operations serialize with closing an account instead of racing it: either
-- the change commits first and archive_account reads the new balance, or the
-- account closes first and this trigger sees archived_at and rejects.
create or replace function public.protect_closed_account_balances()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform a.id
    from public.accounts a
    where a.owner_id = old.owner_id
      and a.id in (old.account_id, old.counterpart_account_id)
    order by a.id
    for update;

    if exists (
      select 1
      from public.accounts a
      where a.owner_id = old.owner_id
        and a.id in (old.account_id, old.counterpart_account_id)
        and a.archived_at is not null
    ) then
      raise exception 'movement touches a closed account'
        using errcode = 'KA008';
    end if;

    return old;
  end if;

  -- Date, category, note and tags do not change any derived balance, so a
  -- movement that names a closed account can still be annotated.
  if new.type is not distinct from old.type
     and new.amount is not distinct from old.amount
     and new.account_id is not distinct from old.account_id
     and new.counterpart_account_id is not distinct from old.counterpart_account_id then
    return new;
  end if;

  perform a.id
  from public.accounts a
  where a.owner_id = new.owner_id
    and a.id in (
      old.account_id,
      old.counterpart_account_id,
      new.account_id,
      new.counterpart_account_id
    )
  order by a.id
  for update;

  if exists (
    select 1
    from public.accounts a
    where a.owner_id = new.owner_id
      and a.id in (
        old.account_id,
        old.counterpart_account_id,
        new.account_id,
        new.counterpart_account_id
      )
      and a.archived_at is not null
  ) then
    raise exception 'movement touches a closed account'
      using errcode = 'KA008';
  end if;

  return new;
end;
$$;

drop trigger if exists transactions_protect_closed_accounts
  on public.transactions;

create trigger transactions_protect_closed_accounts
  before update or delete on public.transactions
  for each row execute function public.protect_closed_account_balances();

-- ============================================================================
-- Validate only the references that actually changed
-- ============================================================================
-- The insert validator checks every reference because all of them are new. An
-- update may keep a reference that is archived (history is allowed to point at
-- archived rows), so it must not reject an unchanged archived category just
-- because the account changed. The trigger fires only when one of the three
-- reference columns changes, and the function checks only those.
create or replace function public.validate_active_transaction_references_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Lock every account the movement will reference, lowest id first, matching
  -- the insert validator and protect_closed_account_balances.
  perform a.id
  from public.accounts a
  where a.owner_id = new.owner_id
    and a.id in (new.account_id, new.counterpart_account_id)
  order by a.id
  for update;

  if new.account_id is distinct from old.account_id
     and exists (
       select 1
       from public.accounts a
       where a.id = new.account_id
         and a.owner_id = new.owner_id
         and a.archived_at is not null
     ) then
    raise exception 'account is archived'
      using errcode = 'KA001';
  end if;

  if new.counterpart_account_id is distinct from old.counterpart_account_id
     and new.counterpart_account_id is not null
     and exists (
       select 1
       from public.accounts a
       where a.id = new.counterpart_account_id
         and a.owner_id = new.owner_id
         and a.archived_at is not null
     ) then
    raise exception 'destination account is archived'
      using errcode = 'KA002';
  end if;

  if new.category_id is distinct from old.category_id
     and new.category_id is not null then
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

drop trigger if exists transactions_validate_active_references_update
  on public.transactions;

create trigger transactions_validate_active_references_update
  before update of account_id, counterpart_account_id, category_id
  on public.transactions
  for each row
  when (
    new.account_id is distinct from old.account_id
    or new.counterpart_account_id is distinct from old.counterpart_account_id
    or new.category_id is distinct from old.category_id
  )
  execute function public.validate_active_transaction_references_update();

-- ============================================================================
-- update_transaction_with_tags
-- ============================================================================
-- The movement and the set of tags it carries change as one unit of work.
-- Amounts arrive as the validated decimal string and are cast here, at the
-- database boundary, exactly like create_transaction_with_tags.
create or replace function public.update_transaction_with_tags(
  p_transaction_id uuid,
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
  -- Lock the row first. RLS means another user's movement simply is not found.
  perform 1
  from public.transactions t
  where t.id = p_transaction_id
  for update;

  if not found then
    raise exception 'transaction not found'
      using errcode = 'P0002';
  end if;

  if p_type = 'transfer' and coalesce(array_length(p_tag_ids, 1), 0) > 0 then
    raise exception 'transfers cannot carry tags'
      using errcode = 'KA005';
  end if;

  -- Lock the requested tags in id order before touching the links, matching
  -- create_transaction_with_tags. Two edits sharing tags in opposite orders
  -- then acquire their locks in the same global order and cannot deadlock.
  if coalesce(array_length(p_tag_ids, 1), 0) > 0 then
    perform tg.id
    from public.tags tg
    where tg.owner_id = (select auth.uid())
      and tg.id = any(p_tag_ids)
    order by tg.id
    for update;
  end if;

  update public.transactions
  set type = p_type,
      amount = p_amount::numeric(16, 2),
      account_id = p_account_id,
      counterpart_account_id = p_counterpart_account_id,
      category_id = p_category_id,
      occurred_on = p_occurred_on,
      note = p_note
  where id = p_transaction_id
  returning * into v_transaction;

  -- Remove the tags the user unchecked. Links that stay are left untouched so
  -- an archived tag already attached to history never has to satisfy the
  -- "new links cannot use an archived tag" rule again.
  delete from public.transaction_tags tt
  where tt.transaction_id = p_transaction_id
    and not (tt.tag_id = any(coalesce(p_tag_ids, '{}')));

  -- Insert only genuinely new links. ON CONFLICT alone is not enough: its
  -- BEFORE INSERT trigger would fire for a kept link and could reject an
  -- archived tag that is already part of the movement.
  if coalesce(array_length(p_tag_ids, 1), 0) > 0 then
    insert into public.transaction_tags (transaction_id, tag_id)
    select p_transaction_id, requested.tag_id
    from (select distinct unnest(p_tag_ids) as tag_id) as requested
    where not exists (
      select 1
      from public.transaction_tags tt
      where tt.transaction_id = p_transaction_id
        and tt.tag_id = requested.tag_id
    );
  end if;

  return v_transaction;
end;
$$;

-- ============================================================================
-- delete_transaction
-- ============================================================================
-- A hard delete is correct because balances are derived: the row stops
-- contributing, which is exactly the reversal the user expects. The BEFORE
-- DELETE trigger protects closed accounts and serializes with archive_account;
-- the tag links cascade with the movement.
create or replace function public.delete_transaction(p_transaction_id uuid)
returns public.transactions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_transaction public.transactions;
begin
  delete from public.transactions t
  where t.id = p_transaction_id
  returning * into v_transaction;

  if not found then
    raise exception 'transaction not found'
      using errcode = 'P0002';
  end if;

  return v_transaction;
end;
$$;

-- ============================================================================
-- Privileges
-- ============================================================================
revoke execute
  on function public.update_transaction_with_tags(
    uuid, text, text, uuid, uuid, uuid, date, text, uuid[]
  )
  from public, anon;
grant execute
  on function public.update_transaction_with_tags(
    uuid, text, text, uuid, uuid, uuid, date, text, uuid[]
  )
  to authenticated;

revoke execute on function public.delete_transaction(uuid) from public, anon;
grant execute on function public.delete_transaction(uuid) to authenticated;
