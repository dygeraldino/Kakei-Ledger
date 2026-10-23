-- Aggregation for /metricas.
--
-- One read-only function returns every number the page needs for a period and
-- its comparable window: totals, a zero-filled series, category breakdowns and
-- an optional per-category series for the drill. Aggregating in Postgres keeps
-- the browser from receiving the ledger and guarantees that the KPI totals, the
-- chart series and the category rows all descend from the same filtered set.
--
-- Semantics match the rest of the ledger:
--   * transfers are internal and never count as income, expense or donation;
--   * donations are their own outflow type, separate from expenses;
--   * net balance is income - expense - donation (same as the dashboard);
--   * archived categories still name their history;
--   * a movement without a category is a real row, not a missing one.
--
-- SECURITY INVOKER keeps RLS in force: the function sees exactly the rows the
-- caller could select. No dynamic SQL is used; p_bucket is a validated argument
-- to date_trunc, not interpolated into a query.

create or replace function public.get_period_analytics(
  p_from date,
  p_to date,
  p_prev_from date,
  p_prev_to date,
  p_bucket text default 'day',
  p_account_id uuid default null,
  p_category_id uuid default null,
  p_uncategorized boolean default false
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if p_bucket not in ('day', 'week', 'month') then
    raise exception 'invalid bucket'
      using errcode = '22023',
      detail = p_bucket;
  end if;

  if p_from > p_to then
    raise exception 'range start is after range end'
      using errcode = '22023';
  end if;

  if p_prev_from > p_prev_to then
    raise exception 'comparison range start is after its end'
      using errcode = '22023';
  end if;

  if p_category_id is not null and p_uncategorized then
    raise exception 'choose a category or the uncategorized bucket, not both'
      using errcode = '22023';
  end if;

  return (
    with filtered as (
      select
        t.id,
        t.type,
        t.amount,
        t.category_id,
        date_trunc(p_bucket, t.occurred_on::timestamp)::date as bucket
      from public.transactions t
      where t.type <> 'transfer'
        and t.occurred_on between p_from and p_to
        and (p_account_id is null or t.account_id = p_account_id)
    ),
    previous as (
      select
        t.id,
        t.type,
        t.amount,
        t.category_id
      from public.transactions t
      where t.type <> 'transfer'
        and t.occurred_on between p_prev_from and p_prev_to
        and (p_account_id is null or t.account_id = p_account_id)
    ),
    totals as (
      select
        coalesce(sum(amount) filter (where type = 'income'), 0)::numeric(16, 2)
          as income,
        coalesce(sum(amount) filter (where type = 'expense'), 0)::numeric(16, 2)
          as expense,
        coalesce(sum(amount) filter (where type = 'donation'), 0)::numeric(16, 2)
          as donation,
        count(*)::integer as movements
      from filtered
    ),
    previous_totals as (
      select
        coalesce(sum(amount) filter (where type = 'income'), 0)::numeric(16, 2)
          as income,
        coalesce(sum(amount) filter (where type = 'expense'), 0)::numeric(16, 2)
          as expense,
        coalesce(sum(amount) filter (where type = 'donation'), 0)::numeric(16, 2)
          as donation,
        count(*)::integer as movements
      from previous
    ),
    bucket_totals as (
      select
        bucket,
        coalesce(sum(amount) filter (where type = 'income'), 0)::numeric(16, 2)
          as income,
        coalesce(sum(amount) filter (where type = 'expense'), 0)::numeric(16, 2)
          as expense,
        coalesce(sum(amount) filter (where type = 'donation'), 0)::numeric(16, 2)
          as donation,
        count(*)::integer as movements
      from filtered
      group by bucket
    ),
    bucket_series as (
      select generate_series(
        date_trunc(p_bucket, p_from::timestamp)::date,
        date_trunc(p_bucket, p_to::timestamp)::date,
        case p_bucket
          when 'day' then interval '1 day'
          when 'week' then interval '1 week'
          else interval '1 month'
        end
      )::date as start
    ),
    series as (
      select
        s.start,
        coalesce(bt.income, 0)::numeric(16, 2) as income,
        coalesce(bt.expense, 0)::numeric(16, 2) as expense,
        coalesce(bt.donation, 0)::numeric(16, 2) as donation,
        coalesce(bt.movements, 0)::integer as movements
      from bucket_series s
      left join bucket_totals bt on bt.bucket = s.start
    ),
    category_keys as (
      select category_id from filtered group by category_id
      union
      select category_id from previous group by category_id
    ),
    category_totals as (
      select
        category_id,
        coalesce(sum(amount) filter (where type = 'income'), 0)::numeric(16, 2)
          as income,
        coalesce(sum(amount) filter (where type = 'expense'), 0)::numeric(16, 2)
          as expense,
        coalesce(sum(amount) filter (where type = 'donation'), 0)::numeric(16, 2)
          as donation,
        count(*)::integer as movements
      from filtered
      group by category_id
    ),
    previous_category_totals as (
      select
        category_id,
        coalesce(sum(amount) filter (where type = 'income'), 0)::numeric(16, 2)
          as income,
        coalesce(sum(amount) filter (where type = 'expense'), 0)::numeric(16, 2)
          as expense,
        coalesce(sum(amount) filter (where type = 'donation'), 0)::numeric(16, 2)
          as donation,
        count(*)::integer as movements
      from previous
      group by category_id
    ),
    categories as (
      select
        k.category_id as id,
        case
          when k.category_id is null then 'Sin categoría'
          else coalesce(c.name, 'Categoría')
        end as name,
        coalesce(ct.income, 0)::numeric(16, 2) as income,
        coalesce(ct.expense, 0)::numeric(16, 2) as expense,
        coalesce(ct.donation, 0)::numeric(16, 2) as donation,
        coalesce(ct.movements, 0)::integer as movements,
        coalesce(pct.income, 0)::numeric(16, 2) as prev_income,
        coalesce(pct.expense, 0)::numeric(16, 2) as prev_expense,
        coalesce(pct.donation, 0)::numeric(16, 2) as prev_donation,
        coalesce(pct.movements, 0)::integer as prev_movements
      from category_keys k
      left join category_totals ct
        on ct.category_id is not distinct from k.category_id
      left join previous_category_totals pct
        on pct.category_id is not distinct from k.category_id
      left join public.categories c on c.id = k.category_id
    ),
    category_bucket_totals as (
      select
        bucket,
        coalesce(sum(amount) filter (where type = 'income'), 0)::numeric(16, 2)
          as income,
        coalesce(sum(amount) filter (where type = 'expense'), 0)::numeric(16, 2)
          as expense,
        coalesce(sum(amount) filter (where type = 'donation'), 0)::numeric(16, 2)
          as donation,
        count(*)::integer as movements
      from filtered
      where (p_uncategorized and category_id is null)
         or (
           not p_uncategorized
           and p_category_id is not null
           and category_id = p_category_id
         )
      group by bucket
    ),
    category_series as (
      select
        s.start,
        coalesce(cbt.income, 0)::numeric(16, 2) as income,
        coalesce(cbt.expense, 0)::numeric(16, 2) as expense,
        coalesce(cbt.donation, 0)::numeric(16, 2) as donation,
        coalesce(cbt.movements, 0)::integer as movements
      from bucket_series s
      left join category_bucket_totals cbt on cbt.bucket = s.start
    )
    select jsonb_build_object(
      'current', (
        select jsonb_build_object(
          'income', income,
          'expense', expense,
          'donation', donation,
          'movements', movements
        )
        from totals
      ),
      'previous', (
        select jsonb_build_object(
          'income', income,
          'expense', expense,
          'donation', donation,
          'movements', movements
        )
        from previous_totals
      ),
      'series', (
        select coalesce(
          jsonb_agg(
            jsonb_build_object(
              'start', start,
              'income', income,
              'expense', expense,
              'donation', donation,
              'movements', movements
            )
            order by start
          ),
          '[]'::jsonb
        )
        from series
      ),
      'categories', (
        select coalesce(
          jsonb_agg(
            jsonb_build_object(
              'id', id,
              'name', name,
              'income', income,
              'expense', expense,
              'donation', donation,
              'movements', movements,
              'prev_income', prev_income,
              'prev_expense', prev_expense,
              'prev_donation', prev_donation,
              'prev_movements', prev_movements
            )
            order by name
          ),
          '[]'::jsonb
        )
        from categories
      ),
      'category_series', (
        case
          when p_category_id is not null or p_uncategorized then (
            select coalesce(
              jsonb_agg(
                jsonb_build_object(
                  'start', start,
                  'income', income,
                  'expense', expense,
                  'donation', donation,
                  'movements', movements
                )
                order by start
              ),
              '[]'::jsonb
            )
            from category_series
          )
          else null
        end
      )
    )
  );
end;
$$;

comment on function public.get_period_analytics(
  date, date, date, date, text, uuid, uuid, boolean
) is
  'Aggregated income, expense, donation, series and category totals for a period and its comparable window. Transfers are excluded.';

revoke execute
  on function public.get_period_analytics(
    date, date, date, date, text, uuid, uuid, boolean
  )
  from public, anon;

grant execute
  on function public.get_period_analytics(
    date, date, date, date, text, uuid, uuid, boolean
  )
  to authenticated;
