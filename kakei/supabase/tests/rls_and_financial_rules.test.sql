-- Run with: npx supabase test db
-- Covers cross-user isolation (RLS + composite foreign keys) and the
-- financial rules for transfers, categories and derived balances.
begin;

create extension if not exists pgtap with schema extensions;
create schema if not exists tests;

set local search_path = public, extensions;

create or replace function tests.authenticate_as(user_id uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', user_id, 'role', 'authenticated')::text,
    true
  );
end;
$$;

select plan(22);

-- ---------------------------------------------------------------------------
-- Fixtures (created as postgres, before impersonation)
-- ---------------------------------------------------------------------------
insert into auth.users (
  id, instance_id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  (
    '11111111-1111-1111-1111-111111111111',
    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'alice@kakei.test', now(), '{"provider":"email","providers":["email"]}',
    '{}', now(), now()
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'bob@kakei.test', now(), '{"provider":"email","providers":["email"]}',
    '{}', now(), now()
  );

insert into public.accounts (id, owner_id, name, kind) values
  (
    'a0000000-0000-4000-8000-000000000001',
    '11111111-1111-1111-1111-111111111111', 'Cuenta principal', 'bank'
  ),
  (
    'a0000000-0000-4000-8000-000000000002',
    '11111111-1111-1111-1111-111111111111', 'Efectivo', 'cash'
  ),
  (
    'b0000000-0000-4000-8000-000000000001',
    '22222222-2222-2222-2222-222222222222', 'Cuenta de Bob', 'bank'
  );

insert into public.categories (id, owner_id, name, kind) values
  (
    'c0000000-0000-4000-8000-000000000001',
    '11111111-1111-1111-1111-111111111111', 'Salario', 'income'
  ),
  (
    'c0000000-0000-4000-8000-000000000002',
    '11111111-1111-1111-1111-111111111111', 'Comida', 'expense'
  );

-- ---------------------------------------------------------------------------
-- Cross-user isolation as Alice
-- ---------------------------------------------------------------------------
select tests.authenticate_as('11111111-1111-1111-1111-111111111111');

select is(
  (select count(*)::int from public.accounts),
  2,
  'Alice sees only her two accounts'
);

select is(
  (select count(*)::int
   from public.accounts
   where id = 'b0000000-0000-4000-8000-000000000001'),
  0,
  'Alice cannot see Bob account'
);

select is_empty(
  $$ delete from public.accounts
     where id = 'b0000000-0000-4000-8000-000000000001'
     returning id $$,
  'Alice cannot delete Bob account'
);

select throws_ok(
  $$ insert into public.accounts (owner_id, name, kind)
     values ('22222222-2222-2222-2222-222222222222', 'Intrusa', 'cash') $$,
  '42501',
  null,
  'Alice cannot create an account owned by Bob'
);

select throws_ok(
  $$ update public.accounts
     set owner_id = '22222222-2222-2222-2222-222222222222'
     where id = 'a0000000-0000-4000-8000-000000000001' $$,
  '42501',
  null,
  'Alice cannot reassign her account to Bob'
);

select throws_ok(
  $$ insert into public.transactions (type, amount, account_id, occurred_on)
     values ('income', 1000,
             'b0000000-0000-4000-8000-000000000001', current_date) $$,
  '23503',
  null,
  'Alice cannot reference a Bob account from a transaction'
);

select throws_ok(
  $$ insert into public.transactions
       (type, amount, account_id, counterpart_account_id, occurred_on)
     values ('transfer', 1000,
             'a0000000-0000-4000-8000-000000000001',
             'a0000000-0000-4000-8000-000000000001', current_date) $$,
  '23514',
  null,
  'A transfer cannot use the same account twice'
);

select throws_ok(
  $$ insert into public.transactions
       (type, amount, account_id, counterpart_account_id, category_id, occurred_on)
     values ('transfer', 1000,
             'a0000000-0000-4000-8000-000000000001',
             'a0000000-0000-4000-8000-000000000002',
             'c0000000-0000-4000-8000-000000000002', current_date) $$,
  '23514',
  null,
  'A transfer cannot carry a category'
);

select throws_ok(
  $$ insert into public.transactions
       (type, amount, account_id, category_id, occurred_on)
     values ('income', 1000,
             'a0000000-0000-4000-8000-000000000001',
             'c0000000-0000-4000-8000-000000000002', current_date) $$,
  '23514',
  null,
  'An expense category cannot be used on income'
);

select throws_ok(
  $$ insert into public.transactions (type, amount, account_id, occurred_on)
     values ('expense', 0,
             'a0000000-0000-4000-8000-000000000001', current_date) $$,
  '23514',
  null,
  'Amount must be positive'
);

-- ---------------------------------------------------------------------------
-- Financial rules: balances and net worth
-- ---------------------------------------------------------------------------
insert into public.transactions
  (type, amount, account_id, category_id, occurred_on)
values
  ('income', 5000000.00,
   'a0000000-0000-4000-8000-000000000001',
   'c0000000-0000-4000-8000-000000000001', current_date),
  ('expense', 1200000.00,
   'a0000000-0000-4000-8000-000000000001',
   'c0000000-0000-4000-8000-000000000002', current_date),
  ('donation', 300000.00,
   'a0000000-0000-4000-8000-000000000001',
   null, current_date);

insert into public.transactions
  (type, amount, account_id, counterpart_account_id, occurred_on)
values
  ('transfer', 800000.00,
   'a0000000-0000-4000-8000-000000000001',
   'a0000000-0000-4000-8000-000000000002', current_date);

select is(
  (select balance
   from public.account_balances
   where account_id = 'a0000000-0000-4000-8000-000000000001'),
  2700000.00::numeric,
  'Source balance subtracts expense, donation and transfer'
);

select is(
  (select balance
   from public.account_balances
   where account_id = 'a0000000-0000-4000-8000-000000000002'),
  800000.00::numeric,
  'Destination account receives the transfer'
);

select is(
  (select sum(balance) from public.account_balances),
  3500000.00::numeric,
  'Net worth is unchanged by an internal transfer'
);

select is(
  (select income
   from public.monthly_summaries
   where month = date_trunc('month', current_date)::date),
  5000000.00::numeric,
  'Monthly summary adds income'
);

select is(
  (select expenses
   from public.monthly_summaries
   where month = date_trunc('month', current_date)::date),
  1200000.00::numeric,
  'Monthly summary adds expenses'
);

select is(
  (select donations
   from public.monthly_summaries
   where month = date_trunc('month', current_date)::date),
  300000.00::numeric,
  'Monthly summary adds donations separately'
);

select is(
  (select movements
   from public.monthly_summaries
   where month = date_trunc('month', current_date)::date),
  3,
  'Monthly summary excludes transfers from the movement count'
);

-- ---------------------------------------------------------------------------
-- Category validation on UPDATE (split insert/update triggers)
-- ---------------------------------------------------------------------------
select lives_ok(
  $upd$
    update public.transactions
    set note = 'nota editada'
    where type = 'income' and amount = 5000000.00
  $upd$,
  'A note-only update passes the category validation'
);

select throws_ok(
  $$ update public.transactions
     set type = 'expense'
     where type = 'income' and amount = 5000000.00 $$,
  '23514',
  null,
  'Changing a transaction type invalidates its income category'
);

-- ---------------------------------------------------------------------------
-- Read models respect RLS too
-- ---------------------------------------------------------------------------
reset role;
select tests.authenticate_as('22222222-2222-2222-2222-222222222222');

select is_empty(
  $$ select * from public.monthly_summaries $$,
  'Bob sees no monthly summaries'
);

select is_empty(
  $$ select * from public.category_usage $$,
  'Bob sees no category usage'
);

-- ---------------------------------------------------------------------------
-- Anonymous clients have no table privileges
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '', true);

set local role anon;

select throws_ok(
  $$ select count(*) from public.accounts $$,
  '42501',
  null,
  'Anonymous role cannot read accounts'
);

reset role;

select * from finish();
rollback;
