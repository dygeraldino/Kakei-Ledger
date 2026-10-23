-- Run with: npx supabase test db
-- Covers editing and deleting movements through the RPCs, the balance effects
-- of each movement type, tag link replacement, archived references, and the
-- rule that a closed account never stops carrying a zero balance.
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

select plan(58);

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
    'alice-edit@kakei.test', now(), '{"provider":"email","providers":["email"]}',
    '{}', now(), now()
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'bob-edit@kakei.test', now(), '{"provider":"email","providers":["email"]}',
    '{}', now(), now()
  );

insert into public.accounts (id, owner_id, name, kind) values
  (
    'aa000000-0000-4000-8000-000000000001',
    '11111111-1111-1111-1111-111111111111', 'Principal', 'bank'
  ),
  (
    'aa000000-0000-4000-8000-000000000002',
    '11111111-1111-1111-1111-111111111111', 'Efectivo', 'cash'
  ),
  (
    'aa000000-0000-4000-8000-000000000003',
    '11111111-1111-1111-1111-111111111111', 'Ahorros', 'wallet'
  ),
  (
    'aa000000-0000-4000-8000-000000000004',
    '11111111-1111-1111-1111-111111111111', 'Casa', 'cash'
  ),
  (
    'aa000000-0000-4000-8000-000000000005',
    '11111111-1111-1111-1111-111111111111', 'Borrar', 'cash'
  ),
  (
    'bb000000-0000-4000-8000-000000000001',
    '22222222-2222-2222-2222-222222222222', 'Cuenta de Bob', 'bank'
  );

insert into public.categories (id, owner_id, name, kind, archived_at) values
  (
    'cc000000-0000-4000-8000-000000000001',
    '11111111-1111-1111-1111-111111111111', 'Salario', 'income', null
  ),
  (
    'cc000000-0000-4000-8000-000000000002',
    '11111111-1111-1111-1111-111111111111', 'Comida', 'expense', null
  ),
  (
    'cc000000-0000-4000-8000-000000000003',
    '11111111-1111-1111-1111-111111111111', 'Viajes', 'expense', null
  ),
  (
    'cc000000-0000-4000-8000-000000000004',
    '11111111-1111-1111-1111-111111111111', 'Vieja', 'expense', now()
  ),
  (
    'dd000000-0000-4000-8000-000000000001',
    '22222222-2222-2222-2222-222222222222', 'Comida de Bob', 'expense', null
  );

insert into public.tags (id, owner_id, name, archived_at) values
  (
    'ee000000-0000-4000-8000-000000000001',
    '11111111-1111-1111-1111-111111111111', 'Madre', null
  ),
  (
    'ee000000-0000-4000-8000-000000000002',
    '11111111-1111-1111-1111-111111111111', 'Bus', null
  ),
  (
    'ee000000-0000-4000-8000-000000000003',
    '11111111-1111-1111-1111-111111111111', 'Vieja', now()
  );

-- ---------------------------------------------------------------------------
-- Editing a movement: type, amount, account, category and tags
-- ---------------------------------------------------------------------------
select tests.authenticate_as('11111111-1111-1111-1111-111111111111');

select lives_ok(
  $$ select public.create_transaction_with_tags(
       p_type => 'expense',
       p_amount => '100',
       p_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_category_id => 'cc000000-0000-4000-8000-000000000002',
       p_occurred_on => '2025-02-10',
       p_note => 'editable',
       p_tag_ids => array['ee000000-0000-4000-8000-000000000001']::uuid[]
     ) $$,
  'A movement starts as an expense with one tag'
);

select lives_ok(
  $$ select public.update_transaction_with_tags(
       p_transaction_id => (
         select id from public.transactions where note = 'editable'
       ),
       p_type => 'income',
       p_amount => '250',
       p_account_id => 'aa000000-0000-4000-8000-000000000002',
       p_category_id => 'cc000000-0000-4000-8000-000000000001',
       p_occurred_on => '2025-02-11',
       p_note => 'editado',
       p_tag_ids => array[
         'ee000000-0000-4000-8000-000000000001',
         'ee000000-0000-4000-8000-000000000002'
       ]::uuid[]
     ) $$,
  'An expense can be corrected into an income on another account'
);

select is(
  (select t.type || '|' || t.amount::text || '|' || t.account_id::text
          || '|' || t.category_id::text || '|' || coalesce(t.note, '')
   from public.transactions t
   where t.note = 'editado'),
  'income|250.00|aa000000-0000-4000-8000-000000000002|cc000000-0000-4000-8000-000000000001|editado',
  'The row keeps the corrected type, amount, account, category and note'
);

select is(
  (select count(*)::int
   from public.transaction_tags tt
   join public.transactions t
     on t.id = tt.transaction_id and t.owner_id = tt.owner_id
   where t.note = 'editado'),
  2,
  'The edit replaces the tag set'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000001'),
  0::numeric,
  'The original account no longer carries the expense'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000002'),
  250.00::numeric,
  'The new account receives the corrected income'
);

select is(
  (select income from public.monthly_summaries
   where month = '2025-02-01'),
  250.00::numeric,
  'The monthly summary counts the corrected income'
);

select is(
  (select expenses from public.monthly_summaries
   where month = '2025-02-01'),
  0::numeric,
  'The monthly summary no longer counts the original expense'
);

select lives_ok(
  $$ select public.update_transaction_with_tags(
       p_transaction_id => (
         select id from public.transactions where note = 'editado'
       ),
       p_type => 'transfer',
       p_amount => '250',
       p_account_id => 'aa000000-0000-4000-8000-000000000002',
       p_counterpart_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_occurred_on => '2025-02-11',
       p_note => 'editado'
     ) $$,
  'An income can be corrected into a transfer'
);

select is(
  (select count(*)::int
   from public.transaction_tags tt
   join public.transactions t
     on t.id = tt.transaction_id and t.owner_id = tt.owner_id
   where t.note = 'editado'),
  0,
  'Becoming a transfer removes every tag link'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000001'),
  250.00::numeric,
  'The destination account receives the corrected transfer'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000002'),
  (-250.00)::numeric,
  'The source account reflects the corrected transfer instead of the income'
);

select lives_ok(
  $$ select public.update_transaction_with_tags(
       p_transaction_id => (
         select id from public.transactions where note = 'editado'
       ),
       p_type => 'expense',
       p_amount => '80',
       p_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_category_id => 'cc000000-0000-4000-8000-000000000002',
       p_occurred_on => '2025-02-12',
       p_note => 'gasto final',
       p_tag_ids => array['ee000000-0000-4000-8000-000000000002']::uuid[]
     ) $$,
  'A transfer can be corrected back into an expense'
);

select is(
  (select array_agg(tg.name order by tg.name)
   from public.transaction_tags tt
   join public.transactions t
     on t.id = tt.transaction_id and t.owner_id = tt.owner_id
   join public.tags tg
     on tg.id = tt.tag_id and tg.owner_id = tt.owner_id
   where t.note = 'gasto final'),
  array['Bus']::text[],
  'The final edit leaves exactly the selected tag'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000001'),
  (-80.00)::numeric,
  'The expense is charged to the account chosen in the edit'
);

select is(
  (select expenses from public.monthly_summaries
   where month = '2025-02-01'),
  80.00::numeric,
  'The monthly summary reflects the final expense'
);

select is(
  (select income from public.monthly_summaries
   where month = '2025-02-01'),
  0::numeric,
  'The monthly summary no longer counts the discarded income'
);

select throws_ok(
  $$ select public.update_transaction_with_tags(
       p_transaction_id => (
         select id from public.transactions where note = 'gasto final'
       ),
       p_type => 'transfer',
       p_amount => '80',
       p_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_counterpart_account_id => 'aa000000-0000-4000-8000-000000000002',
       p_occurred_on => '2025-02-12',
       p_tag_ids => array['ee000000-0000-4000-8000-000000000002']::uuid[]
     ) $$,
  'KA005',
  null,
  'An edit cannot turn a movement with tags into a transfer'
);

select throws_ok(
  $$ select public.update_transaction_with_tags(
       p_transaction_id => (
         select id from public.transactions where note = 'gasto final'
       ),
       p_type => 'expense',
       p_amount => '80',
       p_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_category_id => 'cc000000-0000-4000-8000-000000000002',
       p_occurred_on => '2025-02-12',
       p_tag_ids => array['ee000000-0000-4000-8000-000000000003']::uuid[]
     ) $$,
  'KA004',
  null,
  'An edit cannot add an archived tag'
);

select throws_ok(
  $$ select public.update_transaction_with_tags(
       p_transaction_id => (
         select id from public.transactions where note = 'gasto final'
       ),
       p_type => 'income',
       p_amount => '80',
       p_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_category_id => 'cc000000-0000-4000-8000-000000000002',
       p_occurred_on => '2025-02-12'
     ) $$,
  '23514',
  null,
  'Changing the type to income rejects an expense category'
);

select throws_ok(
  $$ select public.update_transaction_with_tags(
       p_transaction_id => '99999999-9999-4999-8999-999999999999',
       p_type => 'expense',
       p_amount => '10',
       p_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_occurred_on => '2025-02-12'
     ) $$,
  'P0002',
  null,
  'Editing a missing movement reports not found'
);

select throws_ok(
  $$ select public.update_transaction_with_tags(
       p_transaction_id => (
         select id from public.transactions where note = 'gasto final'
       ),
       p_type => 'expense',
       p_amount => '80',
       p_account_id => 'bb000000-0000-4000-8000-000000000001',
       p_occurred_on => '2025-02-12'
     ) $$,
  '23503',
  null,
  'An edit cannot point a movement at another user account'
);

-- ---------------------------------------------------------------------------
-- An archived category stays usable on the movement that already has it
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.create_transaction_with_tags(
       p_type => 'expense',
       p_amount => '60',
       p_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_category_id => 'cc000000-0000-4000-8000-000000000003',
       p_occurred_on => '2025-03-05',
       p_note => 'viaje'
     ) $$,
  'A movement is created with an active category'
);

update public.categories
set archived_at = now()
where id = 'cc000000-0000-4000-8000-000000000003';

select lives_ok(
  $$ select public.update_transaction_with_tags(
       p_transaction_id => (
         select id from public.transactions where note = 'viaje'
       ),
       p_type => 'expense',
       p_amount => '70',
       p_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_category_id => 'cc000000-0000-4000-8000-000000000003',
       p_occurred_on => '2025-03-05',
       p_note => 'viaje corregido'
     ) $$,
  'The amount of a movement with an archived category can still be corrected'
);

select is(
  (select amount from public.transactions where note = 'viaje corregido'),
  70.00::numeric,
  'The corrected amount is stored'
);

select lives_ok(
  $$ select public.update_transaction_with_tags(
       p_transaction_id => (
         select id from public.transactions where note = 'viaje corregido'
       ),
       p_type => 'expense',
       p_amount => '70',
       p_account_id => 'aa000000-0000-4000-8000-000000000004',
       p_category_id => 'cc000000-0000-4000-8000-000000000003',
       p_occurred_on => '2025-03-05',
       p_note => 'viaje corregido'
     ) $$,
  'Changing the account does not re-reject the unchanged archived category'
);

select is(
  (select account_id from public.transactions where note = 'viaje corregido'),
  'aa000000-0000-4000-8000-000000000004'::uuid,
  'The movement moved to the requested account'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000004'),
  (-70.00)::numeric,
  'The new account carries the expense'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000001'),
  (-80.00)::numeric,
  'The previous account is back to its balance without the moved expense'
);

select throws_ok(
  $$ select public.update_transaction_with_tags(
       p_transaction_id => (
         select id from public.transactions where note = 'viaje corregido'
       ),
       p_type => 'expense',
       p_amount => '70',
       p_account_id => 'aa000000-0000-4000-8000-000000000004',
       p_category_id => 'cc000000-0000-4000-8000-000000000004',
       p_occurred_on => '2025-03-05'
     ) $$,
  'KA003',
  null,
  'A different archived category cannot be assigned'
);

-- ---------------------------------------------------------------------------
-- A closed account keeps a zero balance
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.create_transaction_with_tags(
       p_type => 'income',
       p_amount => '1000',
       p_account_id => 'aa000000-0000-4000-8000-000000000003',
       p_occurred_on => '2025-04-01',
       p_note => 'cierre ingreso'
     ) $$,
  'The account to close receives an income'
);

select lives_ok(
  $$ select public.create_transaction_with_tags(
       p_type => 'expense',
       p_amount => '1000',
       p_account_id => 'aa000000-0000-4000-8000-000000000003',
       p_occurred_on => '2025-04-01',
       p_note => 'cierre gasto'
     ) $$,
  'The account to close receives an expense'
);

select lives_ok(
  $$ select public.archive_account('aa000000-0000-4000-8000-000000000003') $$,
  'The account closes because its balance is zero'
);

select lives_ok(
  $$ select public.update_transaction_with_tags(
       p_transaction_id => (
         select id from public.transactions where note = 'cierre ingreso'
       ),
       p_type => 'income',
       p_amount => '1000',
       p_account_id => 'aa000000-0000-4000-8000-000000000003',
       p_occurred_on => '2025-04-01',
       p_note => 'cierre ingreso anotado'
     ) $$,
  'A metadata-only edit is still allowed on a closed account'
);

select is(
  (select note from public.transactions where note = 'cierre ingreso anotado'),
  'cierre ingreso anotado',
  'The note of the historical movement is updated'
);

select throws_ok(
  $$ select public.update_transaction_with_tags(
       p_transaction_id => (
         select id from public.transactions where note = 'cierre ingreso anotado'
       ),
       p_type => 'income',
       p_amount => '1200',
       p_account_id => 'aa000000-0000-4000-8000-000000000003',
       p_occurred_on => '2025-04-01',
       p_note => 'cierre ingreso anotado'
     ) $$,
  'KA008',
  null,
  'Changing the amount of a movement on a closed account is rejected'
);

select throws_ok(
  $$ select public.update_transaction_with_tags(
       p_transaction_id => (
         select id from public.transactions where note = 'cierre ingreso anotado'
       ),
       p_type => 'donation',
       p_amount => '1000',
       p_account_id => 'aa000000-0000-4000-8000-000000000003',
       p_occurred_on => '2025-04-01',
       p_note => 'cierre ingreso anotado'
     ) $$,
  'KA008',
  null,
  'Changing the type of a movement on a closed account is rejected'
);

select throws_ok(
  $$ select public.delete_transaction((
       select id from public.transactions where note = 'cierre ingreso anotado'
     )) $$,
  'KA008',
  null,
  'Deleting an income from a closed account is rejected'
);

select throws_ok(
  $$ select public.delete_transaction((
       select id from public.transactions where note = 'cierre gasto'
     )) $$,
  'KA008',
  null,
  'Deleting an expense from a closed account is rejected'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000003'),
  0::numeric,
  'The closed account still carries a zero balance'
);

-- ---------------------------------------------------------------------------
-- Deleting movements reverses their balance effects
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.create_transaction_with_tags(
       p_type => 'income',
       p_amount => '500',
       p_account_id => 'aa000000-0000-4000-8000-000000000005',
       p_occurred_on => '2025-01-10',
       p_note => 'borrar ingreso'
     ) $$,
  'The deletion account receives an income'
);

select lives_ok(
  $$ select public.create_transaction_with_tags(
       p_type => 'expense',
       p_amount => '200',
       p_account_id => 'aa000000-0000-4000-8000-000000000005',
       p_occurred_on => '2025-01-10',
       p_note => 'borrar gasto'
     ) $$,
  'The deletion account receives an expense'
);

select lives_ok(
  $$ select public.create_transaction_with_tags(
       p_type => 'transfer',
       p_amount => '100',
       p_account_id => 'aa000000-0000-4000-8000-000000000005',
       p_counterpart_account_id => 'aa000000-0000-4000-8000-000000000002',
       p_occurred_on => '2025-01-10',
       p_note => 'borrar transferencia'
     ) $$,
  'The deletion account sends a transfer'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000005'),
  200.00::numeric,
  'The deletion account starts at 200'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000002'),
  100.00::numeric,
  'The transfer destination starts at 100'
);

select lives_ok(
  $$ select public.delete_transaction((
       select id from public.transactions where note = 'borrar ingreso'
     )) $$,
  'An income is deleted'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000005'),
  (-300.00)::numeric,
  'Deleting an income subtracts it from the account that received it'
);

select is(
  coalesce(
    (select income from public.monthly_summaries
     where month = '2025-01-01'),
    0
  ),
  0::numeric,
  'The deleted income disappears from the monthly summary'
);

select lives_ok(
  $$ select public.delete_transaction((
       select id from public.transactions where note = 'borrar gasto'
     )) $$,
  'An expense is deleted'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000005'),
  (-100.00)::numeric,
  'Deleting an expense returns it to the account that paid it'
);

select lives_ok(
  $$ select public.delete_transaction((
       select id from public.transactions where note = 'borrar transferencia'
     )) $$,
  'A transfer is deleted'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000005'),
  0::numeric,
  'Deleting a transfer returns the money to the source account'
);

select is(
  (select balance from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000002'),
  0::numeric,
  'Deleting a transfer removes the money from the destination account'
);

select is(
  coalesce(
    (select movements from public.monthly_summaries
     where month = '2025-01-01'),
    0
  ),
  0,
  'The deleted movements disappear from the monthly summary'
);

select throws_ok(
  $$ select public.delete_transaction('99999999-9999-4999-8999-999999999999') $$,
  'P0002',
  null,
  'Deleting a missing movement reports not found'
);

-- ---------------------------------------------------------------------------
-- Another user cannot edit or delete the movement
-- ---------------------------------------------------------------------------
reset role;
select tests.authenticate_as('22222222-2222-2222-2222-222222222222');

select throws_ok(
  $$ select public.update_transaction_with_tags(
       p_transaction_id => (
         select id from public.transactions where note = 'viaje corregido'
       ),
       p_type => 'expense',
       p_amount => '10',
       p_account_id => 'bb000000-0000-4000-8000-000000000001',
       p_occurred_on => '2025-03-05'
     ) $$,
  'P0002',
  null,
  'Bob cannot edit a movement owned by Alice'
);

select throws_ok(
  $$ select public.delete_transaction((
       select id from public.transactions where note = 'viaje corregido'
     )) $$,
  'P0002',
  null,
  'Bob cannot delete a movement owned by Alice'
);

reset role;
select tests.authenticate_as('11111111-1111-1111-1111-111111111111');

select is(
  (select count(*)::int
   from public.transactions
   where note = 'viaje corregido'),
  1,
  'Alice movement survived both attempts'
);

select * from finish();
rollback;
