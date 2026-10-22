-- Kakei — initial schema (accounts, categories, transactions).
--
-- Monetary amounts use NUMERIC(16, 2): exact decimal arithmetic (never float),
-- scale 2 for bank-grade fractions (interest, statements) even though COP
-- circulates without cents, and 14 integer digits (up to ~99.9 trillion COP)
-- which is far beyond household scale. Amounts are always positive; the
-- movement type defines their meaning.
--
-- Transfers are a single row with a source account and a counterpart account.
-- Balances are derived from movements (account_balances view); no cached
-- balance can drift from the ledger.
--
-- Loans are intentionally out of scope for this first version.

-- ============================================================================
-- accounts
-- ============================================================================
create table public.accounts (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid()
             references auth.users (id) on delete cascade,
  name       text not null check (length(btrim(name)) between 1 and 80),
  kind       text not null check (kind in ('bank', 'cash', 'wallet')),
  -- Single-currency v1: COP only. The column exists so multi-currency can
  -- later be added without reshaping every balance query.
  currency   text not null default 'COP' check (currency = 'COP'),
  notes      text check (notes is null or length(notes) <= 500),
  created_at timestamptz not null default now(),
  -- Enables composite foreign keys that make cross-user references impossible.
  unique (id, owner_id)
);

comment on table public.accounts is
  'User-owned accounts (bank, cash, wallet). Balance is derived, never stored.';

alter table public.accounts enable row level security;

-- ============================================================================
-- categories
-- ============================================================================
create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid()
             references auth.users (id) on delete cascade,
  name       text not null check (length(btrim(name)) between 1 and 60),
  kind       text not null check (kind in ('income', 'expense')),
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);

comment on table public.categories is
  'User-owned income/expense categories. Kind must match the movement type.';

alter table public.categories enable row level security;

create unique index categories_owner_name_ci
  on public.categories (owner_id, lower(name));

-- ============================================================================
-- transactions
-- ============================================================================
create table public.transactions (
  id                     uuid primary key default gen_random_uuid(),
  owner_id               uuid not null default auth.uid()
                         references auth.users (id) on delete cascade,
  type                   text not null
                         check (type in ('income', 'expense', 'donation', 'transfer')),
  amount                 numeric(16, 2) not null check (amount > 0),
  account_id             uuid not null,
  counterpart_account_id uuid,
  category_id            uuid,
  occurred_on            date not null default current_date,
  note                   text check (note is null or length(note) <= 500),
  created_at             timestamptz not null default now(),

  -- Transfer: both accounts are mandatory, distinct, and it has no category.
  -- Every other type: one account, no counterpart.
  constraint transactions_shape_check check (
    (type = 'transfer'
       and account_id is not null
       and counterpart_account_id is not null
       and counterpart_account_id <> account_id
       and category_id is null)
    or (type <> 'transfer'
       and account_id is not null
       and counterpart_account_id is null)
  ),

  -- Composite FKs carry owner_id: a row can never reference another user's
  -- account or category, not even for a service_role write.
  -- NO ACTION (not RESTRICT) so deleting auth.users can cascade through
  -- transactions and accounts in one statement; direct deletes of referenced
  -- accounts/categories are still rejected at the end of the statement.
  constraint transactions_account_fk foreign key (account_id, owner_id)
    references public.accounts (id, owner_id) on delete no action,
  constraint transactions_counterpart_fk foreign key (counterpart_account_id, owner_id)
    references public.accounts (id, owner_id) on delete no action,
  constraint transactions_category_fk foreign key (category_id, owner_id)
    references public.categories (id, owner_id) on delete no action
);

comment on table public.transactions is
  'Ledger entries: income, expense, donation or internal transfer. Amounts are positive.';

alter table public.transactions enable row level security;

create index transactions_owner_date_idx
  on public.transactions (owner_id, occurred_on desc);
create index transactions_account_idx
  on public.transactions (account_id);
create index transactions_counterpart_idx
  on public.transactions (counterpart_account_id)
  where counterpart_account_id is not null;
create index transactions_category_idx
  on public.transactions (category_id)
  where category_id is not null;

-- Category kind must be compatible with the movement type. Requires a JOIN,
-- so it lives in a trigger instead of a CHECK constraint.
create or replace function public.validate_transaction_category()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  expected_kind text;
begin
  if new.category_id is null then
    return new;
  end if;

  expected_kind := case when new.type = 'income' then 'income' else 'expense' end;

  if not exists (
    select 1
    from public.categories c
    where c.id = new.category_id
      and c.owner_id = new.owner_id
      and c.kind = expected_kind
  ) then
    raise exception 'category does not match transaction type'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger transactions_validate_category
  before insert or update on public.transactions
  for each row execute function public.validate_transaction_category();

-- A category kind cannot change while transactions already use it.
create or replace function public.prevent_category_kind_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.kind is distinct from old.kind
     and exists (select 1 from public.transactions t where t.category_id = old.id) then
    raise exception 'category kind is locked by existing transactions'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger categories_prevent_kind_change
  before update of kind on public.categories
  for each row execute function public.prevent_category_kind_change();

-- ============================================================================
-- Row Level Security
-- ============================================================================
-- Separate policies per operation; UPDATE uses WITH CHECK so nobody can
-- reassign a row to another owner. auth.uid() is wrapped in a subselect so
-- Postgres can cache it per statement.

create policy accounts_select_own on public.accounts
  for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy accounts_insert_own on public.accounts
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy accounts_update_own on public.accounts
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy accounts_delete_own on public.accounts
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

create policy categories_select_own on public.categories
  for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy categories_insert_own on public.categories
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy categories_update_own on public.categories
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy categories_delete_own on public.categories
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

create policy transactions_select_own on public.transactions
  for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy transactions_insert_own on public.transactions
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy transactions_update_own on public.transactions
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy transactions_delete_own on public.transactions
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

-- ============================================================================
-- Derived balances
-- ============================================================================
-- Each transaction contributes signed movements: non-transfer rows move their
-- own account (income +, expense/donation -); a transfer subtracts from the
-- source and adds to the counterpart. Summing per account gives its balance,
-- and summing every balance makes internal transfers cancel out (net worth).
-- security_invoker keeps the caller's RLS when reading the view.
create view public.account_balances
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
       coalesce(sum(m.amount), 0)::numeric(16, 2) as balance
from public.accounts a
left join signed_movements m
  on m.account_id = a.id
 and m.owner_id = a.owner_id
group by a.id, a.owner_id, a.name, a.kind, a.currency;

-- ============================================================================
-- Privileges
-- ============================================================================
grant select, insert, update, delete
  on public.accounts, public.categories, public.transactions
  to authenticated;

grant select on public.account_balances to authenticated;

-- RLS already blocks anon, but explicit revokes keep the surface small.
revoke all
  on public.accounts, public.categories, public.transactions, public.account_balances
  from anon;
