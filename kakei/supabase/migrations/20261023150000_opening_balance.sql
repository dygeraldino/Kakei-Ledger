-- Kakei — opening balance (saldo inicial).
--
-- An account can start with money already in it. That opening amount is a
-- fixed attribute of the account, not a movement: it never appears in the
-- ledger, the metrics or the monthly summaries, and it reaches every balance
-- through the account_balances view, which stays the single source of truth.
--
-- Editing an account (name, notes) and correcting its balance ("this is how
-- much the account holds today") are one atomic call: update_account locks
-- the row, recounts the movements fresh while holding the lock, and stores
-- opening = current - movements. The movement validators take FOR UPDATE on
-- the same row, so a concurrent movement either commits before the recount
-- or waits and then lands on fresh numbers.
--
-- Closed accounts keep an exactly-zero balance (archive_account enforces
-- it), so once closed the opening balance becomes immutable: update_account
-- refuses (KA008) and a trigger guard closes the side door of direct UPDATEs
-- through the Data API.

-- ============================================================================
-- accounts.opening_balance
-- ============================================================================
alter table public.accounts
  add column opening_balance numeric(16, 2) not null
  default 0
  constraint accounts_opening_balance_check check (opening_balance >= 0);

comment on column public.accounts.opening_balance is
  'Money the account already held when it joined the ledger. Fixed at creation, adjusted only through update_account; never a movement.';

-- ============================================================================
-- account_balances gains the opening amount
-- ============================================================================
-- The balance remains derived: opening + signed movements. The new column is
-- appended after archived_at so existing consumers of the first seven
-- columns are untouched.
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
       (a.opening_balance + coalesce(sum(m.amount), 0))::numeric(16, 2) as balance,
       a.archived_at,
       a.opening_balance
from public.accounts a
left join signed_movements m
  on m.account_id = a.id
 and m.owner_id = a.owner_id
group by a.id, a.owner_id, a.name, a.kind, a.currency, a.archived_at, a.opening_balance;

comment on column public.account_balances.opening_balance is
  'The account''s opening amount; balance is opening_balance plus its movements.';

-- ============================================================================
-- Closed accounts keep their opening balance
-- ============================================================================
-- archive_account guarantees a closed account carries an exactly-zero
-- derived balance. A later opening change would break that invariant from
-- under it, so it is rejected (KA008) — including changes coming straight
-- from the Data API, not only through update_account.
create or replace function public.prevent_closed_account_opening_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.archived_at is not null
     and new.opening_balance is distinct from old.opening_balance then
    raise exception 'closed accounts keep their opening balance'
      using errcode = 'KA008';
  end if;

  return new;
end;
$$;

create trigger accounts_protect_opening
  before update of opening_balance on public.accounts
  for each row execute function public.prevent_closed_account_opening_change();

-- ============================================================================
-- create_account / update_account
-- ============================================================================
-- Creation is a plain insert, but it still crosses the database boundary
-- carrying the validated decimal string: create_account casts opening into
-- NUMERIC(16,2) here, exactly like create_transaction_with_tags, so no
-- binary float ever intervenes. SECURITY INVOKER keeps RLS in force; the
-- table checks reject an empty name (23514) and a negative opening (23514).
create or replace function public.create_account(
  p_name text,
  p_kind text,
  p_notes text default null,
  p_opening_balance text default null
)
returns public.accounts
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_account public.accounts;
begin
  -- owner_id falls back to auth.uid(), matching the RLS insert policy.
  insert into public.accounts (name, kind, notes, opening_balance)
  values (
    p_name,
    p_kind,
    p_notes,
    coalesce(p_opening_balance, '0')::numeric(16, 2)
  )
  returning * into v_account;

  return v_account;
end;
$$;

-- One atomic edit for an account: identity (name and optional notes) and,
-- when the caller sends a balance, the correction "this is how much the
-- account holds today", stored as opening_balance = current - movements.
-- SECURITY INVOKER keeps RLS and every trigger in force.
--   P0002  account not found (or not owned by the caller)
--   KA008  a closed account cannot be given a new balance
--   KA009  the sent balance would imply a negative opening balance
-- Name and notes re-validate against the table checks (23514 on violation).
create or replace function public.update_account(
  p_account_id uuid,
  p_name text,
  p_notes text default null,
  p_current_balance text default null
)
returns public.accounts
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_account public.accounts;
  v_movements numeric(16, 2);
  v_opening numeric(16, 2);
begin
  -- Lock before reading, exactly like archive_account: a movement insert
  -- takes the same lock in its validator, so the recount below cannot drift
  -- from a movement that commits while the edit is in flight.
  select a.* into v_account
  from public.accounts a
  where a.id = p_account_id
    and a.owner_id = (select auth.uid())
  for update;

  if not found then
    raise exception 'account not found'
      using errcode = 'P0002';
  end if;

  if p_current_balance is not null then
    if v_account.archived_at is not null then
      raise exception 'closed accounts cannot be rebalanced'
        using errcode = 'KA008';
    end if;

    -- Fresh recount under the lock. Same signed-movement shape as the view,
    -- so what the user sees and what is adjusted can never disagree.
    select coalesce(sum(m.amount), 0) into v_movements
    from (
      select case when t.type = 'income' then t.amount else -t.amount end as amount
      from public.transactions t
      where t.owner_id = v_account.owner_id
        and t.account_id = p_account_id
        and t.type <> 'transfer'
      union all
      select -t.amount
      from public.transactions t
      where t.owner_id = v_account.owner_id
        and t.type = 'transfer'
        and t.account_id = p_account_id
      union all
      select t.amount
      from public.transactions t
      where t.owner_id = v_account.owner_id
        and t.type = 'transfer'
        and t.counterpart_account_id = p_account_id
    ) m;

    -- The balance always arrives as the validated decimal string and is cast
    -- at the database boundary: no binary float intervenes.
    v_opening := p_current_balance::numeric(16, 2) - v_movements;

    if v_opening < 0 then
      raise exception 'opening balance cannot be negative'
        using errcode = 'KA009',
        detail = v_movements::text;
    end if;
  end if;

  update public.accounts a
  set name = p_name,
      notes = p_notes,
      opening_balance = coalesce(v_opening, a.opening_balance)
  where a.id = p_account_id
    and a.owner_id = (select auth.uid())
  returning * into v_account;

  return v_account;
end;
$$;

-- ============================================================================
-- Privileges
-- ============================================================================
revoke execute
  on function public.create_account(text, text, text, text)
  from public, anon;
grant execute
  on function public.create_account(text, text, text, text)
  to authenticated;

revoke execute
  on function public.update_account(uuid, text, text, text)
  from public, anon;
grant execute
  on function public.update_account(uuid, text, text, text)
  to authenticated;
