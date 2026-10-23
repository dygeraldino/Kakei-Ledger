-- Run with: npx supabase test db
-- Covers the opening balance: the derived balance equals opening + movements,
-- update_account edits identity and (by "this is how much there is today")
-- recomputes the opening under a lock, closed accounts keep their opening,
-- and the view/direct-writes agree on the same rule.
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

select plan(35);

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
    'alice-opening@kakei.test', now(), '{"provider":"email","providers":["email"]}',
    '{}', now(), now()
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'bob-opening@kakei.test', now(), '{"provider":"email","providers":["email"]}',
    '{}', now(), now()
  );

insert into public.accounts (id, owner_id, name, kind, opening_balance) values
  (
    'aa000000-0000-4000-8000-000000000001',
    '11111111-1111-1111-1111-111111111111', 'Banco principal', 'bank', 1000
  ),
  (
    'aa000000-0000-4000-8000-000000000002',
    '11111111-1111-1111-1111-111111111111', 'Cartera', 'wallet', 0
  ),
  (
    'aa000000-0000-4000-8000-000000000003',
    '11111111-1111-1111-1111-111111111111', 'Ahorros', 'bank', 100
  ),
  (
    'bb000000-0000-4000-8000-000000000001',
    '22222222-2222-2222-2222-222222222222', 'Cuenta de Bob', 'bank', 0
  );

select tests.authenticate_as('11111111-1111-1111-1111-111111111111');

-- ---------------------------------------------------------------------------
-- The balance is opening + movements
-- ---------------------------------------------------------------------------
select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000002'),
  0::numeric,
  'A new account without opening or movements sits at zero'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000001'),
  1000::numeric,
  'An opening balance alone is the whole balance'
);

select is(
  (select opening_balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000001'),
  1000::numeric,
  'The view exposes the opening balance'
);

select lives_ok(
  $$ select public.create_transaction_with_tags(
       p_type => 'income',
       p_amount => '500',
       p_account_id => 'aa000000-0000-4000-8000-000000000001'
     ) $$,
  'Income without category is recorded'
);

select lives_ok(
  $$ select public.create_transaction_with_tags(
       p_type => 'expense',
       p_amount => '200',
       p_account_id => 'aa000000-0000-4000-8000-000000000001'
     ) $$,
  'Expense without category is recorded'
);

select lives_ok(
  $$ select public.create_transaction_with_tags(
       p_type => 'transfer',
       p_amount => '300',
       p_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_counterpart_account_id => 'aa000000-0000-4000-8000-000000000002'
     ) $$,
  'A transfer between Alice accounts is recorded'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000001'),
  1000::numeric,
  'Movements sum on top of the opening (1000 + 500 - 200 - 300)'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000002'),
  300::numeric,
  'The transfer lands on top of the counterpart opening'
);

-- ---------------------------------------------------------------------------
-- update_account: identity and balance are one atomic edit
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.update_account(
       p_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_name => 'Banco principal editado',
       p_notes => 'Nota editada',
       p_current_balance => '2000'
     ) $$,
  'update_account saves name, notes and the corrected balance'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000001'),
  2000::numeric,
  'The sent balance is the balance after the adjustment'
);

select is(
  (select opening_balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000001'),
  2000::numeric,
  'The opening absorbs the correction (2000 - 0 movements)'
);

select is(
  (select name from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000001'),
  'Banco principal editado',
  'The rename commits with the balance adjustment'
);

select lives_ok(
  $$ select public.update_account(
       p_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_name => 'Banco principal'
     ) $$,
  'A name-only edit does not touch the balance'
);

select is(
  (select notes from public.accounts
   where id = 'aa000000-0000-4000-8000-000000000001'),
  null,
  'update_account always overwrites notes with what the caller sent'
);

select is(
  (select opening_balance from public.accounts
   where id = 'aa000000-0000-4000-8000-000000000001'),
  2000::numeric,
  'A name-only edit keeps the adjusted opening'
);

-- ---------------------------------------------------------------------------
-- update_account: guards
-- ---------------------------------------------------------------------------
-- Cartera holds 300 from the transfer; stating "10" would need opening -290.
select throws_ok(
  $$ select public.update_account(
       p_account_id => 'aa000000-0000-4000-8000-000000000002',
       p_name => 'Cartera',
       p_current_balance => '10'
     ) $$,
  'KA009',
  null,
  'A balance below the recorded movements is rejected'
);

select lives_ok(
  $$ select public.update_account(
       p_account_id => 'aa000000-0000-4000-8000-000000000002',
       p_name => 'Cartera',
       p_current_balance => '300'
     ) $$,
  'Stating exactly what there is yields a zero opening (boundary allowed)'
);

select is(
  (select opening_balance from public.accounts
   where id = 'aa000000-0000-4000-8000-000000000002'),
  0::numeric,
  'The zero opening is stored'
);

select throws_ok(
  $$ select public.update_account(
       p_account_id => 'aa000000-0000-4000-8000-000000000002',
       p_name => 'Cartera',
       p_current_balance => 'abc'
     ) $$,
  '22P02',
  null,
  'The balance string must cast to a number'
);

select throws_ok(
  $$ select public.update_account(
       p_account_id => 'aa000000-0000-4000-8000-000000000002',
       p_name => '   '
     ) $$,
  '23514',
  null,
  'An empty name still violates the table check'
);

select throws_ok(
  $$ select public.update_account(
       p_account_id => 'bb000000-0000-4000-8000-000000000001',
       p_name => 'Robo de cuentas'
     ) $$,
  'P0002',
  null,
  'Alice cannot edit Bob''s account'
);

-- ---------------------------------------------------------------------------
-- Closing: the opening joins the balance-zero rule, then becomes immutable
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ select public.archive_account('aa000000-0000-4000-8000-000000000003') $$,
  'KA006',
  null,
  'An account whose opening alone is non-zero cannot close'
);

select lives_ok(
  $$ select public.create_transaction_with_tags(
       p_type => 'expense',
       p_amount => '100',
       p_account_id => 'aa000000-0000-4000-8000-000000000003'
     ) $$,
  'The last expense zeroes the account for closing'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000003'),
  0::numeric,
  'Closing requires exactly zero (opening + movements)'
);

select lives_ok(
  $$ select public.archive_account('aa000000-0000-4000-8000-000000000003') $$,
  'A zeroed account closes'
);

select throws_ok(
  $$ select public.update_account(
       p_account_id => 'aa000000-0000-4000-8000-000000000003',
       p_name => 'Ahorros',
       p_current_balance => '10'
     ) $$,
  'KA008',
  null,
  'A closed account cannot be rebalanced'
);

select throws_ok(
  $$ update public.accounts
     set opening_balance = 500
     where id = 'aa000000-0000-4000-8000-000000000003' $$,
  'KA008',
  null,
  'Direct writes also cannot change a closed opening'
);

select lives_ok(
  $$ select public.update_account(
       p_account_id => 'aa000000-0000-4000-8000-000000000003',
       p_name => 'Ahorros cerrada'
     ) $$,
  'A name-only edit still works on a closed account'
);

select is(
  (select name from public.accounts
   where id = 'aa000000-0000-4000-8000-000000000003'),
  'Ahorros cerrada',
  'The closed account history keeps the edited name'
);

-- ---------------------------------------------------------------------------
-- Direct writes flow into the derived balance on live accounts
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ update public.accounts
     set opening_balance = 999
     where id = 'aa000000-0000-4000-8000-000000000002' $$,
  'A live account accepts a direct opening write'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000002'),
  1299::numeric,
  'The view recomputes from whatever opening the table holds'
);

-- ---------------------------------------------------------------------------
-- create_account casts the validated decimal string at the boundary
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.create_account(
       p_name => 'Nueva con saldo',
       p_kind => 'wallet',
       p_opening_balance => '250'
     ) $$,
  'create_account stores the opening from its decimal string'
);

select is(
  (select balance from public.account_balances
   where opening_balance = 250),
  250::numeric,
  'The new account balance derives from its opening alone'
);

select throws_ok(
  $$ select public.create_account(
       p_name => 'Saldo ileible',
       p_kind => 'wallet',
       p_opening_balance => 'abc'
     ) $$,
  '22P02',
  null,
  'The opening string must cast to a number'
);

select throws_ok(
  $$ select public.create_account(
       p_name => 'Saldo negativo',
       p_kind => 'wallet',
       p_opening_balance => '-5'
     ) $$,
  '23514',
  null,
  'A negative opening violates the table check'
);

select * from finish();
rollback;
