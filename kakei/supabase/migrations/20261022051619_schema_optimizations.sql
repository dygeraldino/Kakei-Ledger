-- Schema optimizations driven by the access paths of the app and the RLS
-- policies. Purely additive: no existing column, policy or view changes.

-- ============================================================================
-- Owner-led composite indexes
-- ============================================================================
-- Every read filters on owner_id (RLS) and then sorts:
--   accounts    -> dashboard list orders by name
--   categories  -> picker orders by kind, then name
-- Ownership is guaranteed by RLS, so an owner-prefixed index lets Postgres
-- filter and produce the requested order from one sorted scan.
-- (categories_owner_name_ci stays as the case-insensitive uniqueness rule.)

create index accounts_owner_name_idx
  on public.accounts (owner_id, name);

create index categories_owner_kind_name_idx
  on public.categories (owner_id, kind, name);

-- ============================================================================
-- Skip redundant category validation work
-- ============================================================================
-- Splitting INSERT and UPDATE lets the UPDATE trigger skip re-validation when
-- the validated triplet (category_id, type, owner_id) did not change, e.g.
-- note-only edits. The WHEN of a trigger that also fires on INSERT cannot
-- reference OLD values (SQLSTATE 42P17), so the INSERT trigger guards only on
-- NEW. The UPDATE trigger is the one that saves the useless work: OLD is
-- valid there, and a NULL NEW.category_id needs no validation.

drop trigger if exists transactions_validate_category on public.transactions;

create trigger transactions_validate_category_insert
  before insert on public.transactions
  for each row
  when (new.category_id is not null)
  execute function public.validate_transaction_category();

create trigger transactions_validate_category_update
  before update on public.transactions
  for each row
  when (
    new.category_id is not null
    and (new.category_id is distinct from old.category_id
      or new.type is distinct from old.type
      or new.owner_id is distinct from old.owner_id)
  )
  execute function public.validate_transaction_category();
