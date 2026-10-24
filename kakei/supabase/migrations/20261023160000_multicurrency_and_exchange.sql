-- Kakei — Multi-currency accounts and currency exchange movements.
--
-- Supported currencies: COP, USD, EUR, MXN, BRL, GBP, JPY, CLP, PEN, ARS, CAD.
-- Each account has exactly one currency, immutable once created.
--
-- Transfers (type = 'transfer') are strictly within the same currency.
-- Exchanges (type = 'exchange') are strictly between different currencies,
-- recording amount (debited from account_id in its currency) and counterpart_amount
-- (credited to counterpart_account_id in its currency).
--
-- Balances and monthly/period aggregations remain strictly derived in Postgres,
-- never mixing or converting amounts of different currencies together.

-- ============================================================================
-- 1. accounts: expand allowed currencies and protect currency immutability
-- ============================================================================
alter table public.accounts
  drop constraint accounts_currency_check,
  add constraint accounts_currency_check
    check (currency in ('COP', 'USD', 'EUR', 'MXN', 'BRL', 'GBP', 'JPY', 'CLP', 'PEN', 'ARS', 'CAD'));

create or replace function public.prevent_account_currency_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.currency is distinct from old.currency then
    raise exception 'account currency cannot be changed'
      using errcode = 'KA012';
  end if;
  return new;
end;
$$;

create trigger accounts_protect_currency
  before update of currency on public.accounts
  for each row execute function public.prevent_account_currency_change();

-- ============================================================================
-- 2. transactions: counterpart_amount, exchange type, and shape constraint
-- ============================================================================
alter table public.transactions
  add column counterpart_amount numeric(16, 2)
  constraint transactions_counterpart_amount_check check (
    counterpart_amount is null or counterpart_amount > 0
  );

comment on column public.transactions.counterpart_amount is
  'Amount credited to counterpart_account_id on currency exchanges, in that account''s currency.';

alter table public.transactions
  drop constraint transactions_type_check,
  add constraint transactions_type_check
    check (type in ('income', 'expense', 'donation', 'transfer', 'exchange'));

alter table public.transactions
  drop constraint transactions_shape_check,
  add constraint transactions_shape_check check (
    (type = 'transfer'
       and account_id is not null
       and counterpart_account_id is not null
       and counterpart_account_id <> account_id
       and category_id is null
       and counterpart_amount is null)
    or (type = 'exchange'
       and account_id is not null
       and counterpart_account_id is not null
       and counterpart_account_id <> account_id
       and category_id is null
       and counterpart_amount is not null)
    or (type not in ('transfer', 'exchange')
       and account_id is not null
       and counterpart_account_id is null
       and counterpart_amount is null)
  );

-- ============================================================================
-- 3. Cross-account currency validations (KA010, KA011)
-- ============================================================================
create or replace function public.validate_transaction_currencies()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_src_currency text;
  v_dst_currency text;
begin
  if new.type in ('transfer', 'exchange') then
    select currency into v_src_currency
    from public.accounts
    where id = new.account_id and owner_id = new.owner_id;

    select currency into v_dst_currency
    from public.accounts
    where id = new.counterpart_account_id and owner_id = new.owner_id;

    if new.type = 'transfer' and v_src_currency <> v_dst_currency then
      raise exception 'transfers require accounts with the same currency'
        using errcode = 'KA010',
        detail = format('source=%s destination=%s', v_src_currency, v_dst_currency);
    end if;

    if new.type = 'exchange' and v_src_currency = v_dst_currency then
      raise exception 'exchanges require accounts with different currencies'
        using errcode = 'KA011',
        detail = format('currency=%s', v_src_currency);
    end if;
  end if;

  return new;
end;
$$;

create trigger transactions_validate_currencies
  before insert or update of type, account_id, counterpart_account_id on public.transactions
  for each row execute function public.validate_transaction_currencies();

-- ============================================================================
-- 4. Update protect_closed_account_balances for counterpart_amount
-- ============================================================================
create or replace function public.protect_closed_account_balances()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform a.id
    from public.accounts a
    where a.owner_id = old.owner_id
      and a.id in (old.account_id, old.counterpart_account_id)
    order by a.id
    for update;

    if exists (
      select 1
      from public.accounts a
      where a.owner_id = old.owner_id
        and a.id in (old.account_id, old.counterpart_account_id)
        and a.archived_at is not null
    ) then
      raise exception 'movement touches a closed account'
        using errcode = 'KA008';
    end if;

    return old;
  end if;

  -- Date, category, note and tags do not change any derived balance.
  if new.type is not distinct from old.type
     and new.amount is not distinct from old.amount
     and new.counterpart_amount is not distinct from old.counterpart_amount
     and new.account_id is not distinct from old.account_id
     and new.counterpart_account_id is not distinct from old.counterpart_account_id then
    return new;
  end if;

  perform a.id
  from public.accounts a
  where a.owner_id = new.owner_id
    and a.id in (
      old.account_id,
      old.counterpart_account_id,
      new.account_id,
      new.counterpart_account_id
    )
  order by a.id
  for update;

  if exists (
    select 1
    from public.accounts a
    where a.owner_id = new.owner_id
      and a.id in (
        old.account_id,
        old.counterpart_account_id,
        new.account_id,
        new.counterpart_account_id
      )
      and a.archived_at is not null
  ) then
    raise exception 'movement touches a closed account'
      using errcode = 'KA008';
  end if;

  return new;
end;
$$;

-- ============================================================================
-- 5. Update account_balances view for exchanges
-- ============================================================================
create or replace view public.account_balances
with (security_invoker = true)
as
with signed_movements as (
  select t.account_id, t.owner_id,
         case when t.type = 'income' then t.amount else -t.amount end as amount
  from public.transactions t
  where t.type not in ('transfer', 'exchange')
  union all
  select t.account_id, t.owner_id, -t.amount
  from public.transactions t
  where t.type in ('transfer', 'exchange')
  union all
  select t.counterpart_account_id, t.owner_id, t.amount
  from public.transactions t
  where t.type = 'transfer'
  union all
  select t.counterpart_account_id, t.owner_id, t.counterpart_amount
  from public.transactions t
  where t.type = 'exchange'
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

-- ============================================================================
-- 6. Update update_account recount query
-- ============================================================================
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

    -- Fresh recount under the lock, matching the account_balances view.
    select coalesce(sum(m.amount), 0) into v_movements
    from (
      select case when t.type = 'income' then t.amount else -t.amount end as amount
      from public.transactions t
      where t.owner_id = v_account.owner_id
        and t.account_id = p_account_id
        and t.type not in ('transfer', 'exchange')
      union all
      select -t.amount
      from public.transactions t
      where t.owner_id = v_account.owner_id
        and t.type in ('transfer', 'exchange')
        and t.account_id = p_account_id
      union all
      select t.amount
      from public.transactions t
      where t.owner_id = v_account.owner_id
        and t.type = 'transfer'
        and t.counterpart_account_id = p_account_id
      union all
      select t.counterpart_amount
      from public.transactions t
      where t.owner_id = v_account.owner_id
        and t.type = 'exchange'
        and t.counterpart_account_id = p_account_id
    ) m;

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
-- 7. Update create_account to accept currency
-- ============================================================================
drop function if exists public.create_account(text, text, text, text);

create or replace function public.create_account(
  p_name text,
  p_kind text,
  p_notes text default null,
  p_opening_balance text default null,
  p_currency text default 'COP'
)
returns public.accounts
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_account public.accounts;
begin
  insert into public.accounts (name, kind, notes, opening_balance, currency)
  values (
    p_name,
    p_kind,
    p_notes,
    coalesce(p_opening_balance, '0')::numeric(16, 2),
    coalesce(p_currency, 'COP')
  )
  returning * into v_account;

  return v_account;
end;
$$;

revoke execute
  on function public.create_account(text, text, text, text, text)
  from public, anon;
grant execute
  on function public.create_account(text, text, text, text, text)
  to authenticated;

-- ============================================================================
-- 8. Update create_transaction_with_tags and update_transaction_with_tags
-- ============================================================================
drop function if exists public.create_transaction_with_tags(text, text, uuid, uuid, uuid, date, text, uuid[]);

create or replace function public.create_transaction_with_tags(
  p_type text,
  p_amount text,
  p_account_id uuid,
  p_counterpart_account_id uuid default null,
  p_category_id uuid default null,
  p_occurred_on date default current_date,
  p_note text default null,
  p_tag_ids uuid[] default '{}',
  p_counterpart_amount text default null
)
returns public.transactions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_transaction public.transactions;
begin
  if p_type in ('transfer', 'exchange') and coalesce(array_length(p_tag_ids, 1), 0) > 0 then
    raise exception 'transfers and exchanges cannot carry tags'
      using errcode = 'KA005';
  end if;

  if coalesce(array_length(p_tag_ids, 1), 0) > 0 then
    perform tg.id
    from public.tags tg
    where tg.owner_id = (select auth.uid())
      and tg.id = any(p_tag_ids)
    order by tg.id
    for update;
  end if;

  insert into public.transactions (
    type, amount, account_id, counterpart_account_id, category_id,
    occurred_on, note, counterpart_amount
  )
  values (
    p_type,
    p_amount::numeric(16, 2),
    p_account_id,
    p_counterpart_account_id,
    p_category_id,
    p_occurred_on,
    p_note,
    case when p_counterpart_amount is not null then p_counterpart_amount::numeric(16, 2) else null end
  )
  returning * into v_transaction;

  if coalesce(array_length(p_tag_ids, 1), 0) > 0 then
    insert into public.transaction_tags (transaction_id, tag_id)
    select v_transaction.id, distinct_tags.tag_id
    from (select distinct unnest(p_tag_ids) as tag_id) as distinct_tags;
  end if;

  return v_transaction;
end;
$$;

revoke execute
  on function public.create_transaction_with_tags(text, text, uuid, uuid, uuid, date, text, uuid[], text)
  from public, anon;
grant execute
  on function public.create_transaction_with_tags(text, text, uuid, uuid, uuid, date, text, uuid[], text)
  to authenticated;

drop function if exists public.update_transaction_with_tags(uuid, text, text, uuid, uuid, uuid, date, text, uuid[]);

create or replace function public.update_transaction_with_tags(
  p_transaction_id uuid,
  p_type text,
  p_amount text,
  p_account_id uuid,
  p_counterpart_account_id uuid default null,
  p_category_id uuid default null,
  p_occurred_on date default current_date,
  p_note text default null,
  p_tag_ids uuid[] default '{}',
  p_counterpart_amount text default null
)
returns public.transactions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_transaction public.transactions;
begin
  perform 1
  from public.transactions t
  where t.id = p_transaction_id
  for update;

  if not found then
    raise exception 'transaction not found'
      using errcode = 'P0002';
  end if;

  if p_type in ('transfer', 'exchange') and coalesce(array_length(p_tag_ids, 1), 0) > 0 then
    raise exception 'transfers and exchanges cannot carry tags'
      using errcode = 'KA005';
  end if;

  if coalesce(array_length(p_tag_ids, 1), 0) > 0 then
    perform tg.id
    from public.tags tg
    where tg.owner_id = (select auth.uid())
      and tg.id = any(p_tag_ids)
    order by tg.id
    for update;
  end if;

  update public.transactions
  set type = p_type,
      amount = p_amount::numeric(16, 2),
      account_id = p_account_id,
      counterpart_account_id = p_counterpart_account_id,
      category_id = p_category_id,
      occurred_on = p_occurred_on,
      note = p_note,
      counterpart_amount = case when p_counterpart_amount is not null then p_counterpart_amount::numeric(16, 2) else null end
  where id = p_transaction_id
  returning * into v_transaction;

  delete from public.transaction_tags tt
  where tt.transaction_id = p_transaction_id;

  if coalesce(array_length(p_tag_ids, 1), 0) > 0 then
    insert into public.transaction_tags (transaction_id, tag_id)
    select v_transaction.id, distinct_tags.tag_id
    from (select distinct unnest(p_tag_ids) as tag_id) as distinct_tags;
  end if;

  return v_transaction;
end;
$$;

revoke execute
  on function public.update_transaction_with_tags(uuid, text, text, uuid, uuid, uuid, date, text, uuid[], text)
  from public, anon;
grant execute
  on function public.update_transaction_with_tags(uuid, text, text, uuid, uuid, uuid, date, text, uuid[], text)
  to authenticated;

-- ============================================================================
-- 9. Update monthly_summaries to include currency
-- ============================================================================
drop view if exists public.monthly_summaries;

create view public.monthly_summaries
with (security_invoker = true)
as
select
  t.owner_id,
  a.currency,
  date_trunc('month', t.occurred_on)::date as month,
  coalesce(sum(t.amount) filter (where t.type = 'income'), 0)::numeric(16, 2)
    as income,
  coalesce(sum(t.amount) filter (where t.type = 'expense'), 0)::numeric(16, 2)
    as expenses,
  coalesce(sum(t.amount) filter (where t.type = 'donation'), 0)::numeric(16, 2)
    as donations,
  count(*) filter (where t.type not in ('transfer', 'exchange'))::integer as movements
from public.transactions t
join public.accounts a on a.id = t.account_id
where t.type not in ('transfer', 'exchange')
group by t.owner_id, a.currency, date_trunc('month', t.occurred_on);

grant select on public.monthly_summaries to authenticated;
revoke all on public.monthly_summaries from anon;

-- ============================================================================
-- 10. Update get_period_analytics to accept p_currency
-- ============================================================================
drop function if exists public.get_period_analytics(date, date, date, date, text, uuid, uuid, boolean);

create or replace function public.get_period_analytics(
  p_from date,
  p_to date,
  p_prev_from date,
  p_prev_to date,
  p_bucket text default 'day',
  p_account_id uuid default null,
  p_category_id uuid default null,
  p_uncategorized boolean default false,
  p_currency text default 'COP'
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

  if p_currency is not null and p_currency not in ('COP', 'USD', 'EUR', 'MXN', 'BRL', 'GBP', 'JPY', 'CLP', 'PEN', 'ARS', 'CAD') then
    raise exception 'invalid currency'
      using errcode = '22023',
      detail = p_currency;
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
      join public.accounts a on a.id = t.account_id
      where t.type not in ('transfer', 'exchange')
        and t.occurred_on between p_from and p_to
        and (p_currency is null or a.currency = p_currency)
        and (p_account_id is null or t.account_id = p_account_id)
    ),
    previous as (
      select
        t.id,
        t.type,
        t.amount,
        t.category_id
      from public.transactions t
      join public.accounts a on a.id = t.account_id
      where t.type not in ('transfer', 'exchange')
        and t.occurred_on between p_prev_from and p_prev_to
        and (p_currency is null or a.currency = p_currency)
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

revoke execute
  on function public.get_period_analytics(
    date, date, date, date, text, uuid, uuid, boolean, text
  )
  from public, anon;

grant execute
  on function public.get_period_analytics(
    date, date, date, date, text, uuid, uuid, boolean, text
  )
  to authenticated;
