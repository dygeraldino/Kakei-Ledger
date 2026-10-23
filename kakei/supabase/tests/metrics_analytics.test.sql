-- Run with: npx supabase test db
-- Covers the /metricas aggregation contract: inclusive date boundaries,
-- transfer exclusion, donation as its own outflow, category and uncategorized
-- buckets, archived category names, comparable windows, zero-filled series,
-- account filters, drill series, cross-user isolation and argument validation.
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

-- Fixed windows keep the assertions independent of the day the suite runs.
create or replace function tests.analytics(
  p_bucket text default 'day',
  p_account_id uuid default null,
  p_category_id uuid default null,
  p_uncategorized boolean default false
)
returns jsonb
language sql
stable
as $$
  select public.get_period_analytics(
    '2026-03-01'::date,
    '2026-03-31'::date,
    '2026-02-01'::date,
    '2026-02-28'::date,
    p_bucket,
    p_account_id,
    p_category_id,
    p_uncategorized
  );
$$;

grant usage on schema tests to authenticated;
grant execute
  on function tests.analytics(text, uuid, uuid, boolean)
  to authenticated;

select plan(38);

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
    'alice-metrics@kakei.test', now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now()
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'bob-metrics@kakei.test', now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now()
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
    'bb000000-0000-4000-8000-000000000001',
    '22222222-2222-2222-2222-222222222222', 'Cuenta de Bob', 'bank'
  );

insert into public.categories (id, owner_id, name, kind) values
  (
    'cc000000-0000-4000-8000-000000000001',
    '11111111-1111-1111-1111-111111111111', 'Salario', 'income'
  ),
  (
    'cc000000-0000-4000-8000-000000000002',
    '11111111-1111-1111-1111-111111111111', 'Comida', 'expense'
  ),
  (
    'cc000000-0000-4000-8000-000000000003',
    '11111111-1111-1111-1111-111111111111', 'Vieja', 'expense'
  ),
  (
    'dd000000-0000-4000-8000-000000000001',
    '22222222-2222-2222-2222-222222222222', 'Comida de Bob', 'expense'
  );

insert into public.transactions
  (owner_id, type, amount, account_id, counterpart_account_id, category_id,
   occurred_on)
values
  -- Current period (March 2026)
  ('11111111-1111-1111-1111-111111111111', 'expense', 100.00,
   'aa000000-0000-4000-8000-000000000001', null,
   'cc000000-0000-4000-8000-000000000002', '2026-03-02'),
  ('11111111-1111-1111-1111-111111111111', 'expense', 50.00,
   'aa000000-0000-4000-8000-000000000001', null,
   'cc000000-0000-4000-8000-000000000002', '2026-03-31'),
  ('11111111-1111-1111-1111-111111111111', 'income', 500.00,
   'aa000000-0000-4000-8000-000000000001', null,
   'cc000000-0000-4000-8000-000000000001', '2026-03-05'),
  ('11111111-1111-1111-1111-111111111111', 'donation', 30.00,
   'aa000000-0000-4000-8000-000000000002', null,
   'cc000000-0000-4000-8000-000000000002', '2026-03-10'),
  ('11111111-1111-1111-1111-111111111111', 'expense', 20.00,
   'aa000000-0000-4000-8000-000000000001', null,
   null, '2026-03-15'),
  ('11111111-1111-1111-1111-111111111111', 'transfer', 999.00,
   'aa000000-0000-4000-8000-000000000001',
   'aa000000-0000-4000-8000-000000000002', null, '2026-03-20'),
  -- Previous period (February 2026)
  ('11111111-1111-1111-1111-111111111111', 'expense', 200.00,
   'aa000000-0000-4000-8000-000000000001', null,
   'cc000000-0000-4000-8000-000000000002', '2026-02-10'),
  ('11111111-1111-1111-1111-111111111111', 'income', 400.00,
   'aa000000-0000-4000-8000-000000000001', null,
   'cc000000-0000-4000-8000-000000000001', '2026-02-10'),
  ('11111111-1111-1111-1111-111111111111', 'expense', 40.00,
   'aa000000-0000-4000-8000-000000000002', null,
   'cc000000-0000-4000-8000-000000000003', '2026-02-20'),
  -- Bob
  ('22222222-2222-2222-2222-222222222222', 'expense', 70.00,
   'bb000000-0000-4000-8000-000000000001', null,
   'dd000000-0000-4000-8000-000000000001', '2026-03-05');

-- "Delete" is archive in Kakei: the old category must keep naming its history.
update public.categories
set archived_at = now()
where id = 'cc000000-0000-4000-8000-000000000003';

-- ---------------------------------------------------------------------------
-- Totals for the current and comparable windows, as Alice
-- ---------------------------------------------------------------------------
select tests.authenticate_as('11111111-1111-1111-1111-111111111111');

select is(
  (tests.analytics()->'current'->>'income')::numeric,
  500.00::numeric,
  'Current income sums only income movements'
);
select is(
  (tests.analytics()->'current'->>'expense')::numeric,
  170.00::numeric,
  'Current expense sums only expense movements (inclusive end date)'
);
select is(
  (tests.analytics()->'current'->>'donation')::numeric,
  30.00::numeric,
  'Donations stay separate from expenses'
);
select is(
  (tests.analytics()->'current'->>'movements')::integer,
  5,
  'Current movements exclude the internal transfer'
);
select is(
  (tests.analytics()->'previous'->>'income')::numeric,
  400.00::numeric,
  'Comparable window returns its own income'
);
select is(
  (tests.analytics()->'previous'->>'expense')::numeric,
  240.00::numeric,
  'Comparable window returns its own expense'
);
select is(
  (tests.analytics()->'previous'->>'donation')::numeric,
  0.00::numeric,
  'A comparable window without donations reports zero'
);
select is(
  (tests.analytics()->'previous'->>'movements')::integer,
  3,
  'Comparable movement count matches the previous window'
);

-- ---------------------------------------------------------------------------
-- Zero-filled series
-- ---------------------------------------------------------------------------
select is(
  jsonb_array_length(tests.analytics()->'series'),
  31,
  'Daily series covers every calendar day of the period'
);
select is(
  tests.analytics()->'series'->0->>'start',
  '2026-03-01',
  'Daily series starts on the first day of the range'
);
select is(
  tests.analytics()->'series'->-1->>'start',
  '2026-03-31',
  'Daily series ends on the last day of the range'
);
select is(
  (
    select (point->>'expense')::numeric
    from jsonb_array_elements(tests.analytics()->'series') as point
    where point->>'start' = '2026-03-01'
  ),
  0.00::numeric,
  'A day without movements is a real zero row'
);
select is(
  (
    with analytics as (select tests.analytics() as data)
    select sum((point->>'expense')::numeric)
    from analytics, jsonb_array_elements(analytics.data->'series') as point
  ),
  170.00::numeric,
  'Series expense adds up to the current expense KPI'
);
select is(
  jsonb_array_length(tests.analytics('week')->'series'),
  6,
  'Weekly series uses ISO week starts inside the range'
);
select is(
  (
    with analytics as (select tests.analytics('week') as data)
    select sum((point->>'expense')::numeric)
    from analytics, jsonb_array_elements(analytics.data->'series') as point
  ),
  170.00::numeric,
  'Weekly buckets preserve the current expense total'
);
select is(
  jsonb_array_length(tests.analytics('month')->'series'),
  1,
  'Monthly series collapses a one-month range into one bucket'
);

-- ---------------------------------------------------------------------------
-- Category breakdown
-- ---------------------------------------------------------------------------
select is(
  (
    with analytics as (select tests.analytics() as data)
    select sum((category->>'expense')::numeric)
    from analytics, jsonb_array_elements(analytics.data->'categories') as category
  ),
  170.00::numeric,
  'Category expense rows add up to the current expense KPI'
);
select is(
  (
    select category->>'name'
    from jsonb_array_elements(tests.analytics()->'categories') as category
    where category->>'id' = 'cc000000-0000-4000-8000-000000000003'
  ),
  'Vieja',
  'An archived category still names its history'
);
select is(
  (
    select (category->>'prev_expense')::numeric
    from jsonb_array_elements(tests.analytics()->'categories') as category
    where category->>'id' = 'cc000000-0000-4000-8000-000000000003'
  ),
  40.00::numeric,
  'Archived category keeps its comparable amount'
);
select is(
  (
    select category->>'name'
    from jsonb_array_elements(tests.analytics()->'categories') as category
    where category->>'id' is null
  ),
  'Sin categoría',
  'Uncategorized movements get an explicit row'
);
select is(
  (
    select (category->>'expense')::numeric
    from jsonb_array_elements(tests.analytics()->'categories') as category
    where category->>'id' is null
  ),
  20.00::numeric,
  'The uncategorized row carries its own amount'
);

-- ---------------------------------------------------------------------------
-- Drill series
-- ---------------------------------------------------------------------------
select is(
  (
    with analytics as (select tests.analytics('day', null,
      'cc000000-0000-4000-8000-000000000002') as data)
    select sum((point->>'expense')::numeric)
    from analytics, jsonb_array_elements(analytics.data->'category_series') as point
  ),
  150.00::numeric,
  'Category drill sums only that category'
);
select is(
  (
    with analytics as (select tests.analytics('day', null,
      'cc000000-0000-4000-8000-000000000002') as data)
    select sum((point->>'donation')::numeric)
    from analytics, jsonb_array_elements(analytics.data->'category_series') as point
  ),
  30.00::numeric,
  'Category drill keeps donation amounts separate'
);
select is(
  (
    with analytics as (select tests.analytics('day', null,
      'cc000000-0000-4000-8000-000000000002') as data)
    select sum((point->>'movements')::integer)
    from analytics, jsonb_array_elements(analytics.data->'category_series') as point
  ),
  3::bigint,
  'Category drill counts its own movements'
);
select is(
  jsonb_array_length(
    tests.analytics('day', null, 'cc000000-0000-4000-8000-000000000002')
      ->'category_series'
  ),
  31,
  'Category drill is zero-filled like the main series'
);
select is(
  (
    with analytics as (select tests.analytics('day', null, null, true) as data)
    select sum((point->>'expense')::numeric)
    from analytics, jsonb_array_elements(analytics.data->'category_series') as point
  ),
  20.00::numeric,
  'Uncategorized drill sums only movements without a category'
);
select is(
  tests.analytics()->'category_series',
  'null'::jsonb,
  'No drill request means no category series'
);

-- ---------------------------------------------------------------------------
-- Account filter
-- ---------------------------------------------------------------------------
select is(
  (tests.analytics('day', 'aa000000-0000-4000-8000-000000000001')
    ->'current'->>'income')::numeric,
  500.00::numeric,
  'Account filter keeps income from the selected account'
);
select is(
  (tests.analytics('day', 'aa000000-0000-4000-8000-000000000001')
    ->'current'->>'donation')::numeric,
  0.00::numeric,
  'Account filter excludes donations recorded on another account'
);
select is(
  (tests.analytics('day', 'aa000000-0000-4000-8000-000000000002')
    ->'current'->>'donation')::numeric,
  30.00::numeric,
  'Account filter keeps donations from the selected account'
);

-- ---------------------------------------------------------------------------
-- Argument validation
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ select public.get_period_analytics(
       '2026-03-01', '2026-03-31', '2026-02-01', '2026-02-28', 'quarter'
     ) $$,
  '22023',
  null,
  'An unknown bucket is rejected'
);
select throws_ok(
  $$ select public.get_period_analytics(
       '2026-03-31', '2026-03-01', '2026-02-01', '2026-02-28'
     ) $$,
  '22023',
  null,
  'A reversed current range is rejected'
);
select throws_ok(
  $$ select public.get_period_analytics(
       '2026-03-01', '2026-03-31', '2026-02-28', '2026-02-01'
     ) $$,
  '22023',
  null,
  'A reversed comparison range is rejected'
);
select throws_ok(
  $$ select tests.analytics(
       'day', null, 'cc000000-0000-4000-8000-000000000002', true
     ) $$,
  '22023',
  null,
  'A category and the uncategorized bucket are mutually exclusive'
);

-- ---------------------------------------------------------------------------
-- Cross-user isolation
-- ---------------------------------------------------------------------------
reset role;
select tests.authenticate_as('22222222-2222-2222-2222-222222222222');

select is(
  (tests.analytics()->'current'->>'expense')::numeric,
  70.00::numeric,
  'Bob only aggregates his own movements'
);
select is(
  jsonb_array_length(tests.analytics()->'categories'),
  1,
  'Bob only sees his own category rows'
);
select is(
  (
    with analytics as (select tests.analytics('day', null,
      'cc000000-0000-4000-8000-000000000002') as data)
    select coalesce(sum((point->>'expense')::numeric), 0)
    from analytics, jsonb_array_elements(analytics.data->'category_series') as point
  ),
  0.00::numeric,
  'Bob cannot drill into a category that belongs to Alice'
);

-- ---------------------------------------------------------------------------
-- Anonymous clients cannot execute the aggregation
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;

select throws_ok(
  $$ select public.get_period_analytics(
       '2026-03-01', '2026-03-31', '2026-02-01', '2026-02-28'
     ) $$,
  '42501',
  null,
  'Anonymous role cannot execute the analytics function'
);

reset role;

select * from finish();
rollback;
