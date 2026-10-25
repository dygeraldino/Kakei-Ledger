-- Run with: npx supabase test db
-- Tests for multi-currency accounts and currency exchange movements.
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

select plan(26);

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
insert into auth.users (
  id, instance_id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  (
    '33333333-3333-3333-3333-333333333333',
    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'carol-currency@kakei.test', now(), '{"provider":"email","providers":["email"]}',
    '{}', now(), now()
  );

insert into public.accounts (id, owner_id, name, kind, currency, opening_balance) values
  (
    'ca000000-0000-4000-8000-000000000001',
    '33333333-3333-3333-3333-333333333333', 'Banco COP', 'bank', 'COP', 1000000
  ),
  (
    'ca000000-0000-4000-8000-000000000002',
    '33333333-3333-3333-3333-333333333333', 'Billetera COP', 'wallet', 'COP', 0
  ),
  (
    'ca000000-0000-4000-8000-000000000003',
    '33333333-3333-3333-3333-333333333333', 'Dolares USD', 'bank', 'USD', 500
  ),
  (
    'ca000000-0000-4000-8000-000000000004',
    '33333333-3333-3333-3333-333333333333', 'Euros EUR', 'bank', 'EUR', 100
  );

insert into public.categories (id, owner_id, name, kind) values
  (
    'cc000000-0000-4000-8000-000000000001',
    '33333333-3333-3333-3333-333333333333', 'Salario', 'income'
  );

insert into public.tags (id, owner_id, name) values
  (
    'c7000000-0000-4000-8000-000000000001',
    '33333333-3333-3333-3333-333333333333', 'ahorro'
  );

select tests.authenticate_as('33333333-3333-3333-3333-333333333333');

-- 1. Invalid currency rejected
select throws_ok(
  $$
    select public.create_account('Test', 'bank', null, '0', 'XYZ')
  $$,
  '23514',
  null,
  'create_account rejects unsupported currency code'
);

-- 2. Valid currency accepted (e.g. JPY, MXN)
select lives_ok(
  $$
    select public.create_account('Cuenta JPY', 'cash', null, '1000', 'JPY')
  $$,
  'create_account accepts supported currency (JPY)'
);

-- 3. Account currency cannot be changed after creation (KA012)
select throws_ok(
  $$
    update public.accounts
    set currency = 'EUR'
    where id = 'ca000000-0000-4000-8000-000000000001'
  $$,
  'KA012',
  'account currency cannot be changed',
  'updating currency on an existing account is rejected with KA012'
);

-- 4. Same-currency transfer succeeds
select lives_ok(
  $$
    select public.create_transaction_with_tags(
      'transfer', '50000', 'ca000000-0000-4000-8000-000000000001',
      'ca000000-0000-4000-8000-000000000002', null, current_date, 'Transferencia local', '{}', null
    )
  $$,
  'transfer between accounts of same currency succeeds'
);

-- 5. Cross-currency transfer fails with KA010
select throws_ok(
  $$
    select public.create_transaction_with_tags(
      'transfer', '50', 'ca000000-0000-4000-8000-000000000001',
      'ca000000-0000-4000-8000-000000000003', null, current_date, 'Transferencia mixta', '{}', null
    )
  $$,
  'KA010',
  'transfers require accounts with the same currency',
  'transfer between different currencies is rejected with KA010'
);

-- 6. Exchange between same-currency accounts fails with KA011
select throws_ok(
  $$
    select public.create_transaction_with_tags(
      'exchange', '10000', 'ca000000-0000-4000-8000-000000000001',
      'ca000000-0000-4000-8000-000000000002', null, current_date, 'Misma divisa', '{}', '10000'
    )
  $$,
  'KA011',
  'exchanges require accounts with different currencies',
  'exchange between same currency accounts is rejected with KA011'
);

-- 7. Exchange without counterpart_amount fails with 23514
select throws_ok(
  $$
    select public.create_transaction_with_tags(
      'exchange', '100', 'ca000000-0000-4000-8000-000000000003',
      'ca000000-0000-4000-8000-000000000001', null, current_date, 'Sin contraparte', '{}', null
    )
  $$,
  '23514',
  null,
  'exchange without counterpart_amount is rejected by shape check'
);

-- 8. Exchange with category fails with 23514
select throws_ok(
  $$
    select public.create_transaction_with_tags(
      'exchange', '100', 'ca000000-0000-4000-8000-000000000003',
      'ca000000-0000-4000-8000-000000000001', 'cc000000-0000-4000-8000-000000000001',
      current_date, 'Con categoría', '{}', '390000'
    )
  $$,
  '23514',
  null,
  'exchange with category is rejected by shape check'
);

-- 9. Exchange with tags fails with KA005
select throws_ok(
  $$
    select public.create_transaction_with_tags(
      'exchange', '100', 'ca000000-0000-4000-8000-000000000003',
      'ca000000-0000-4000-8000-000000000001', null, current_date, 'Con tags',
      array['c7000000-0000-4000-8000-000000000001'::uuid], '390000'
    )
  $$,
  'KA005',
  'transfers and exchanges cannot carry tags',
  'exchange with tags is rejected with KA005'
);

-- 10. Valid exchange: USD to COP
select lives_ok(
  $$
    select public.create_transaction_with_tags(
      'exchange', '100', 'ca000000-0000-4000-8000-000000000003',
      'ca000000-0000-4000-8000-000000000001', null, current_date, 'Venta USD por COP',
      '{}', '390000'
    )
  $$,
  'exchange between USD and COP accounts succeeds'
);

-- 11. Verify derived balance on USD account: 500 opening - 100 debited = 400.00
select results_eq(
  $$
    select balance::numeric(16, 2)
    from public.account_balances
    where account_id = 'ca000000-0000-4000-8000-000000000003'
  $$,
  $$ values (400.00::numeric(16, 2)) $$,
  'account_balances reflects debited amount in origin currency (USD)'
);

-- 12. Verify derived balance on COP account: 1000000 - 50000 + 390000 = 1340000.00
select results_eq(
  $$
    select balance::numeric(16, 2)
    from public.account_balances
    where account_id = 'ca000000-0000-4000-8000-000000000001'
  $$,
  $$ values (1340000.00::numeric(16, 2)) $$,
  'account_balances reflects credited counterpart_amount in destination currency (COP)'
);

-- 13. update_account recount with exchange: rebalance USD account to 450
select lives_ok(
  $$
    select public.update_account('ca000000-0000-4000-8000-000000000003', 'Dolares USD', 'Ajustado', '450')
  $$,
  'update_account properly recounts under lock factoring in exchanges'
);

select results_eq(
  $$
    select balance::numeric(16, 2)
    from public.account_balances
    where account_id = 'ca000000-0000-4000-8000-000000000003'
  $$,
  $$ values (450.00::numeric(16, 2)) $$,
  'account_balances reflects new balance after update_account rebalance'
);

-- 14. archive_account fails with KA006 because balance is 450 (non-zero)
select throws_ok(
  $$
    select public.archive_account('ca000000-0000-4000-8000-000000000003')
  $$,
  'KA006',
  'account balance is not zero',
  'cannot archive account with non-zero balance after exchange'
);

-- 15. Create income in USD
select lives_ok(
  $$
    select public.create_transaction_with_tags(
      'income', '200', 'ca000000-0000-4000-8000-000000000003',
      null, 'cc000000-0000-4000-8000-000000000001', current_date, 'Salario USD',
      '{}', null
    )
  $$,
  'income in USD account succeeds'
);

-- 16. monthly_summaries reflects currency column and isolates USD income
select results_eq(
  $$
    select currency, income::numeric(16, 2), movements
    from public.monthly_summaries
    where currency = 'USD'
      and month = date_trunc('month', current_date)::date
  $$,
  $$ values ('USD'::text, 200.00::numeric(16, 2), 1::integer) $$,
  'monthly_summaries groups by currency and isolates USD income, excluding exchanges'
);

-- 17. get_period_analytics for USD shows 200 income
select is(
  (
    select (public.get_period_analytics(
      current_date, current_date, current_date, current_date,
      'day', null, null, false, 'USD'
    )->'current'->>'income')::numeric(16, 2)
  ),
  200.00::numeric(16, 2),
  'get_period_analytics with p_currency = USD returns exact USD income'
);

-- 18. get_period_analytics for COP shows 0 income (since our COP income was 0)
select is(
  (
    select (public.get_period_analytics(
      current_date, current_date, current_date, current_date,
      'day', null, null, false, 'COP'
    )->'current'->>'income')::numeric(16, 2)
  ),
  0.00::numeric(16, 2),
  'get_period_analytics with p_currency = COP excludes USD income'
);

-- 19. A null currency is rejected: the aggregates are never "all currencies"
select throws_ok(
  $$
    select public.get_period_analytics(
      current_date, current_date, current_date, current_date,
      'day', null, null, false, null
    )
  $$,
  '22023',
  'invalid currency',
  'a null currency is rejected, aggregation stays scoped to one currency'
);

-- 20. get_period_analytics with invalid currency throws 22023
select throws_ok(
  $$
    select public.get_period_analytics(
      current_date, current_date, current_date, current_date,
      'day', null, null, false, 'INVALID'
    )
  $$,
  '22023',
  'invalid currency',
  'get_period_analytics rejects invalid currency code'
);

-- 21. Editing the credited amount of an exchange: 390000 -> 410000
select lives_ok(
  $$
    select public.update_transaction_with_tags(
      (select t.id from public.transactions t where t.type = 'exchange'),
      'exchange', '100', 'ca000000-0000-4000-8000-000000000003',
      'ca000000-0000-4000-8000-000000000001', null, current_date,
      'Venta USD por COP', '{}', '410000'
    )
  $$,
  'update_transaction_with_tags edits the counterpart_amount of an exchange'
);

-- 22. The destination balance follows the new credited amount:
-- 1000000 - 50000 + 410000 = 1360000.00
select results_eq(
  $$
    select balance::numeric(16, 2)
    from public.account_balances
    where account_id = 'ca000000-0000-4000-8000-000000000001'
  $$,
  $$ values (1360000.00::numeric(16, 2)) $$,
  'account_balances uses the edited counterpart_amount for the destination account'
);

-- 23. Deleting an exchange reverses both legs
select lives_ok(
  $$
    select public.delete_transaction(
      (select t.id from public.transactions t where t.type = 'exchange')
    )
  $$,
  'delete_transaction removes an exchange'
);

-- 24. Origin keeps its opening balance plus the USD income: 550 + 200 = 750.00
select results_eq(
  $$
    select balance::numeric(16, 2)
    from public.account_balances
    where account_id = 'ca000000-0000-4000-8000-000000000003'
  $$,
  $$ values (750.00::numeric(16, 2)) $$,
  'deleting an exchange returns the debited amount to the origin account'
);

-- 25. Destination loses the credited amount again: 1360000 - 410000 = 950000.00
select results_eq(
  $$
    select balance::numeric(16, 2)
    from public.account_balances
    where account_id = 'ca000000-0000-4000-8000-000000000001'
  $$,
  $$ values (950000.00::numeric(16, 2)) $$,
  'deleting an exchange removes the credited amount from the destination account'
);

select * from finish();
rollback;
