-- Run with: npx supabase test db
-- Covers archive semantics (history keeps names, archived rows cannot be used
-- for new movements), account closing rules, and tags (N:M, isolation,
-- immutability of transfers, and cascade on movement deletion).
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

select plan(40);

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
    'alice-tags@kakei.test', now(), '{"provider":"email","providers":["email"]}',
    '{}', now(), now()
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'bob-tags@kakei.test', now(), '{"provider":"email","providers":["email"]}',
    '{}', now(), now()
  );

insert into public.accounts (id, owner_id, name, kind) values
  (
    'aa000000-0000-4000-8000-000000000001',
    '11111111-1111-1111-1111-111111111111', 'Cuenta principal', 'bank'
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
    '11111111-1111-1111-1111-111111111111', 'Bono', 'income', now()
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
    '11111111-1111-1111-1111-111111111111', 'Taxi', null
  ),
  (
    'ee000000-0000-4000-8000-000000000004',
    '11111111-1111-1111-1111-111111111111', 'Vieja', now()
  ),
  (
    'ff000000-0000-4000-8000-000000000001',
    '22222222-2222-2222-2222-222222222222', 'Etiqueta de Bob', null
  );

-- ---------------------------------------------------------------------------
-- Tags: creation, usage and isolation as Alice
-- ---------------------------------------------------------------------------
select tests.authenticate_as('11111111-1111-1111-1111-111111111111');

select lives_ok(
  $$ select public.create_transaction_with_tags(
       p_type => 'income',
       p_amount => '1000',
       p_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_category_id => 'cc000000-0000-4000-8000-000000000001',
       p_occurred_on => current_date,
       p_note => 'ingreso etiquetado',
       p_tag_ids => array[
         'ee000000-0000-4000-8000-000000000001',
         'ee000000-0000-4000-8000-000000000002'
       ]::uuid[]
     ) $$,
  'A movement and its tags are inserted atomically'
);

select is(
  (select count(*)::int
   from public.transaction_tags tt
   join public.transactions t
     on t.id = tt.transaction_id and t.owner_id = tt.owner_id
   where t.note = 'ingreso etiquetado'),
  2,
  'The RPC links every requested tag'
);

select is(
  (select count(*)::int from public.tag_usage where movements = 1),
  2,
  'tag_usage counts one movement per used tag'
);

select is(
  (select count(*)::int from public.tags),
  4,
  'Alice sees only her four tags'
);

select is(
  (select count(*)::int
   from public.tags
   where id = 'ff000000-0000-4000-8000-000000000001'),
  0,
  'Alice cannot see a tag owned by Bob'
);

select throws_ok(
  $$ insert into public.tags (owner_id, name)
     values ('22222222-2222-2222-2222-222222222222', 'Intrusa') $$,
  '42501',
  null,
  'Alice cannot create a tag owned by Bob'
);

select throws_ok(
  $$ insert into public.transaction_tags (transaction_id, tag_id)
     select t.id, 'ff000000-0000-4000-8000-000000000001'
     from public.transactions t
     where t.note = 'ingreso etiquetado' $$,
  '23503',
  null,
  'A composite FK prevents linking another user tag'
);

select throws_ok(
  $$ insert into public.tags (name) values ('bus') $$,
  '23505',
  null,
  'Tag names are unique without distinguishing case'
);

select lives_ok(
  $$ select public.create_transaction_with_tags(
       p_type => 'expense',
       p_amount => '300',
       p_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_category_id => 'cc000000-0000-4000-8000-000000000002',
       p_occurred_on => current_date,
       p_note => 'gasto con taxi',
       p_tag_ids => array['ee000000-0000-4000-8000-000000000003']::uuid[]
     ) $$,
  'A second tagged movement is created'
);

update public.tags
set name = 'Mamá'
where id = 'ee000000-0000-4000-8000-000000000001';

select is(
  (select tg.name
   from public.transactions t
   join public.transaction_tags tt
     on tt.transaction_id = t.id and tt.owner_id = t.owner_id
   join public.tags tg
     on tg.id = tt.tag_id and tg.owner_id = tt.owner_id
   where t.note = 'ingreso etiquetado'
     and tt.tag_id = 'ee000000-0000-4000-8000-000000000001'),
  'Mamá',
  'Renaming a tag updates the name shown by history'
);

update public.tags
set archived_at = now()
where id = 'ee000000-0000-4000-8000-000000000003';

select throws_ok(
  $$ select public.create_transaction_with_tags(
       p_type => 'expense',
       p_amount => '10',
       p_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_category_id => 'cc000000-0000-4000-8000-000000000002',
       p_occurred_on => current_date,
       p_tag_ids => array['ee000000-0000-4000-8000-000000000003']::uuid[]
     ) $$,
  'KA004',
  null,
  'An archived tag cannot be used on a new movement'
);

select is(
  (select tg.name
   from public.transactions t
   join public.transaction_tags tt
     on tt.transaction_id = t.id and tt.owner_id = t.owner_id
   join public.tags tg
     on tg.id = tt.tag_id and tg.owner_id = tt.owner_id
   where t.note = 'gasto con taxi'
     and tt.tag_id = 'ee000000-0000-4000-8000-000000000003'),
  'Taxi',
  'An archived tag still names the movements that already use it'
);

select throws_ok(
  $$ update public.transaction_tags
     set tag_id = 'ee000000-0000-4000-8000-000000000003'
     where tag_id = 'ee000000-0000-4000-8000-000000000002'
       and transaction_id = (
         select id from public.transactions where note = 'ingreso etiquetado'
       ) $$,
  'KA004',
  null,
  'An existing link cannot be moved to an archived tag'
);

select throws_ok(
  $$ select public.create_transaction_with_tags(
       p_type => 'transfer',
       p_amount => '50',
       p_account_id => 'aa000000-0000-4000-8000-000000000001',
       p_counterpart_account_id => 'aa000000-0000-4000-8000-000000000002',
       p_occurred_on => current_date,
       p_tag_ids => array['ee000000-0000-4000-8000-000000000001']::uuid[]
     ) $$,
  'KA005',
  null,
  'A transfer cannot carry tags through the RPC'
);

insert into public.transactions
  (type, amount, account_id, counterpart_account_id, occurred_on)
values
  ('transfer', 50,
   'aa000000-0000-4000-8000-000000000001',
   'aa000000-0000-4000-8000-000000000002', current_date);

select throws_ok(
  $$ insert into public.transaction_tags (transaction_id, tag_id)
     select t.id, 'ee000000-0000-4000-8000-000000000001'
     from public.transactions t
     where t.type = 'transfer'
     limit 1 $$,
  'KA005',
  null,
  'The trigger also rejects tag links on a transfer'
);

select throws_ok(
  $$ insert into public.tags (name) values ('vieja') $$,
  '23505',
  null,
  'An archived tag keeps its name reserved'
);

update public.tags
set archived_at = null
where id = 'ee000000-0000-4000-8000-000000000004';

select is(
  (select archived_at from public.tags
   where id = 'ee000000-0000-4000-8000-000000000004'),
  null::timestamptz,
  'Reusing the name of an archived tag reactivates that row'
);

-- ---------------------------------------------------------------------------
-- Categories: archive, rename and reactivation
-- ---------------------------------------------------------------------------
insert into public.transactions
  (type, amount, account_id, category_id, occurred_on, note)
values
  ('expense', 200,
   'aa000000-0000-4000-8000-000000000001',
   'cc000000-0000-4000-8000-000000000003', current_date, 'viaje viejo');

update public.categories
set archived_at = now()
where id = 'cc000000-0000-4000-8000-000000000003';

select is(
  (select c.name
   from public.transactions t
   join public.categories c
     on c.id = t.category_id and c.owner_id = t.owner_id
   where t.note = 'viaje viejo'),
  'Viajes',
  'An archived category still names the movements that already use it'
);

select throws_ok(
  $$ insert into public.transactions
       (type, amount, account_id, category_id, occurred_on)
     values ('expense', 10,
             'aa000000-0000-4000-8000-000000000001',
             'cc000000-0000-4000-8000-000000000003', current_date) $$,
  'KA003',
  null,
  'An archived category cannot be used on a new movement'
);

select throws_ok(
  $$ insert into public.categories (name, kind) values ('viajes', 'expense') $$,
  '23505',
  null,
  'An archived category keeps its name reserved'
);

update public.categories
set name = 'Mercado'
where id = 'cc000000-0000-4000-8000-000000000002';

select is(
  (select c.name
   from public.transactions t
   join public.categories c
     on c.id = t.category_id and c.owner_id = t.owner_id
   where t.note = 'gasto con taxi'),
  'Mercado',
  'Renaming a category updates the name shown by history'
);

update public.categories
set archived_at = null
where id = 'cc000000-0000-4000-8000-000000000003';

select is(
  (select archived_at from public.categories
   where id = 'cc000000-0000-4000-8000-000000000003'),
  null::timestamptz,
  'Reusing the name of an archived category reactivates that row'
);

select is(
  (select count(*)::int
   from public.categories
   where lower(name) = 'viajes'),
  1,
  'Reactivation reuses the row instead of creating a duplicate'
);

-- ---------------------------------------------------------------------------
-- Accounts: zero-balance close and history
-- ---------------------------------------------------------------------------
insert into public.transactions (type, amount, account_id, occurred_on) values
  ('income', 100,
   'aa000000-0000-4000-8000-000000000003', current_date),
  ('expense', 100,
   'aa000000-0000-4000-8000-000000000003', current_date);

select throws_ok(
  $$ select public.archive_account('aa000000-0000-4000-8000-000000000001') $$,
  'KA006',
  null,
  'An account with a non-zero balance cannot be archived'
);

select lives_ok(
  $$ select public.archive_account('aa000000-0000-4000-8000-000000000003') $$,
  'An account with a zero balance can be archived'
);

select ok(
  (select archived_at is not null
   from public.accounts
   where id = 'aa000000-0000-4000-8000-000000000003'),
  'Archiving marks the account as closed'
);

select throws_ok(
  $$ select public.archive_account('aa000000-0000-4000-8000-000000000003') $$,
  'KA007',
  null,
  'An account cannot be archived twice'
);

select throws_ok(
  $$ insert into public.transactions
       (type, amount, account_id, occurred_on)
     values ('expense', 10,
             'aa000000-0000-4000-8000-000000000003', current_date) $$,
  'KA001',
  null,
  'An archived account cannot be the source of a new movement'
);

select throws_ok(
  $$ insert into public.transactions
       (type, amount, account_id, counterpart_account_id, occurred_on)
     values ('transfer', 10,
             'aa000000-0000-4000-8000-000000000001',
             'aa000000-0000-4000-8000-000000000003', current_date) $$,
  'KA002',
  null,
  'An archived account cannot be the destination of a transfer'
);

select is(
  (select a.name
   from public.transactions t
   join public.accounts a
     on a.id = t.account_id and a.owner_id = t.owner_id
   where t.account_id = 'aa000000-0000-4000-8000-000000000003'
     and t.type = 'income'),
  'Ahorros',
  'An archived account still names the movements that already use it'
);

select throws_ok(
  $$ select public.archive_account('ffffffff-ffff-4fff-8fff-ffffffffffff') $$,
  'P0002',
  null,
  'Archiving a missing account reports not found'
);

select is(
  (select balance
   from public.account_balances
   where account_id = 'aa000000-0000-4000-8000-000000000003'),
  0::numeric,
  'An archived account keeps a zero balance'
);

select is(
  (select sum(balance) from public.account_balances),
  500.00::numeric,
  'Net worth is unchanged by closing an account'
);

-- ---------------------------------------------------------------------------
-- Summaries ignore archive state
-- ---------------------------------------------------------------------------
select is(
  (select income
   from public.monthly_summaries
   where month = date_trunc('month', current_date)::date),
  1100.00::numeric,
  'Monthly income still includes movements of archived rows'
);

select is(
  (select expenses
   from public.monthly_summaries
   where month = date_trunc('month', current_date)::date),
  600.00::numeric,
  'Monthly expenses still include movements of archived rows'
);

select is(
  (select movements
   from public.monthly_summaries
   where month = date_trunc('month', current_date)::date),
  5,
  'Monthly movement count still includes movements of archived rows'
);

-- ---------------------------------------------------------------------------
-- Deleting a movement removes its tag links
-- ---------------------------------------------------------------------------
insert into public.transactions
  (type, amount, account_id, occurred_on, note)
values
  ('expense', 1,
   'aa000000-0000-4000-8000-000000000001', current_date, 'movimiento temporal');

insert into public.transaction_tags (transaction_id, tag_id)
select t.id, 'ee000000-0000-4000-8000-000000000001'
from public.transactions t
where t.note = 'movimiento temporal';

select is(
  (select count(*)::int
   from public.transaction_tags tt
   join public.transactions t
     on t.id = tt.transaction_id and t.owner_id = tt.owner_id
   where t.note = 'movimiento temporal'),
  1,
  'A movement can be linked to a tag'
);

delete from public.transactions
where note = 'movimiento temporal';

select is(
  (select count(*)::int
   from public.transaction_tags tt
   join public.transactions t
     on t.id = tt.transaction_id and t.owner_id = tt.owner_id
   where t.note = 'movimiento temporal'),
  0,
  'Deleting a movement cascades its tag links'
);

-- ---------------------------------------------------------------------------
-- Isolation from Bob's side
-- ---------------------------------------------------------------------------
reset role;
select tests.authenticate_as('22222222-2222-2222-2222-222222222222');

select is(
  (select count(*)::int from public.tags),
  1,
  'Bob sees only his own tag'
);

select is(
  (select count(*)::int from public.transaction_tags),
  0,
  'Bob cannot see Alice tag links'
);

select * from finish();
rollback;
