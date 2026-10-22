-- Read models for the app's summary surfaces. Both are security_invoker views,
-- so the RLS policies of the underlying tables keep scoping rows to auth.uid().

-- ============================================================================
-- monthly_summaries
-- ============================================================================
-- One row per user and calendar month with the numbers the dashboard shows.
-- Internal transfers are deliberately excluded: moving money between your own
-- accounts does not change income, spending or net worth.
create view public.monthly_summaries
with (security_invoker = true)
as
select
  t.owner_id,
  date_trunc('month', t.occurred_on)::date as month,
  coalesce(sum(t.amount) filter (where t.type = 'income'), 0)::numeric(16, 2)
    as income,
  coalesce(sum(t.amount) filter (where t.type = 'expense'), 0)::numeric(16, 2)
    as expenses,
  coalesce(sum(t.amount) filter (where t.type = 'donation'), 0)::numeric(16, 2)
    as donations,
  count(*) filter (where t.type <> 'transfer')::integer as movements
from public.transactions t
group by t.owner_id, date_trunc('month', t.occurred_on);

comment on view public.monthly_summaries is
  'Per-user monthly income, expense, donation and movement totals. Transfers are excluded.';

-- ============================================================================
-- category_usage
-- ============================================================================
-- Lets the category list explain which categories are already in use without
-- shipping the whole ledger to the page.
create view public.category_usage
with (security_invoker = true)
as
select
  t.owner_id,
  t.category_id,
  count(*)::integer as movements
from public.transactions t
where t.category_id is not null
group by t.owner_id, t.category_id;

comment on view public.category_usage is
  'Number of transactions that reference each category.';

-- ============================================================================
-- Privileges
-- ============================================================================
grant select on public.monthly_summaries, public.category_usage to authenticated;
revoke all on public.monthly_summaries, public.category_usage from anon;
