import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { CategoryBars } from "@/components/metrics/category-bars";
import { CategoryDrill } from "@/components/metrics/category-drill";
import { KpiCards } from "@/components/metrics/kpi-cards";
import { MetricsFilters } from "@/components/metrics/metrics-filters";
import { PeriodSelector } from "@/components/metrics/period-selector";
import { TrendChart } from "@/components/metrics/trend-chart";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { todayInBogota } from "@/lib/domain/dates";
import {
  formatRangeLabel,
  metricAmount,
  metricTransactionType,
  type AnalyticsCategory,
} from "@/lib/domain/metrics";
import { resolvePeriod } from "@/lib/domain/periods";
import { describeTransactions } from "@/lib/domain/transactions";
import { metricsHref } from "@/lib/metrics-url";
import {
  categoryParamToDrill,
  metricsSearchParamsSchema,
} from "@/lib/schemas/metrics";
import { listAccounts } from "@/modules/accounts/data";
import { getPeriodAnalytics } from "@/modules/analytics/data";
import { listCategories } from "@/modules/categories/data";
import { listTransactionPage } from "@/modules/transactions/data";

export const metadata: Metadata = {
  title: "Métricas",
};

const DETAIL_PAGE_SIZE = 20;

export default async function MetricsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { supabase } = await requireUser();
  const today = todayInBogota();
  const params = metricsSearchParamsSchema.parse(await searchParams);

  const resolution = resolvePeriod(
    { preset: params.p, from: params.desde, to: params.hasta },
    today,
  );
  const rangeError = resolution.ok ? undefined : resolution.error;
  const fallback = resolvePeriod({ preset: "mes" }, today);
  const period = resolution.ok
    ? resolution.period
    : fallback.ok
      ? fallback.period
      : null;

  if (!period) {
    throw new Error("No se pudo resolver el período");
  }

  let drill = categoryParamToDrill(params.cat);
  const requestedCategoryId =
    drill && !drill.uncategorized ? drill.categoryId : null;

  const [allAccounts, allCategories, initialAnalytics, initialDetail] =
    await Promise.all([
      listAccounts(supabase, { includeArchived: true }),
      listCategories(supabase, { includeArchived: true }),
      getPeriodAnalytics(supabase, {
        from: period.from,
        to: period.to,
        previousFrom: period.previousFrom,
        previousTo: period.previousTo,
        bucket: period.bucket,
        accountId: params.cta,
        drill,
      }),
      drill
        ? listTransactionPage(supabase, {
            from: period.from,
            to: period.to,
            type: metricTransactionType(params.tipo),
            categoryId: drill.uncategorized ? "none" : drill.categoryId,
            accountId: params.cta,
            page: params.page,
            pageSize: DETAIL_PAGE_SIZE,
          })
        : Promise.resolve(null),
    ]);

  let analytics = initialAnalytics;
  let detail = initialDetail;

  const accountValid =
    !params.cta || allAccounts.some((account) => account.id === params.cta);
  const categoryValid =
    !drill ||
    drill.uncategorized ||
    !requestedCategoryId ||
    allCategories.some((category) => category.id === requestedCategoryId);

  // A hand-edited URL can name an account or category that no longer exists.
  // Recompute once without the bad filter instead of showing misleading zeros.
  if (!accountValid || !categoryValid) {
    const effectiveDrill = categoryValid ? drill : undefined;
    const effectiveAccountId = accountValid ? params.cta : undefined;

    const [nextAnalytics, nextDetail] = await Promise.all([
      getPeriodAnalytics(supabase, {
        from: period.from,
        to: period.to,
        previousFrom: period.previousFrom,
        previousTo: period.previousTo,
        bucket: period.bucket,
        accountId: effectiveAccountId,
        drill: effectiveDrill,
      }),
      effectiveDrill
        ? listTransactionPage(supabase, {
            from: period.from,
            to: period.to,
            type: metricTransactionType(params.tipo),
            categoryId: effectiveDrill.uncategorized
              ? "none"
              : effectiveDrill.categoryId,
            accountId: effectiveAccountId,
            page: params.page,
            pageSize: DETAIL_PAGE_SIZE,
          })
        : Promise.resolve(null),
    ]);

    analytics = nextAnalytics;
    detail = nextDetail;
    drill = effectiveDrill;
  }

  const effectiveAccountId = accountValid ? params.cta : undefined;
  const activeAccounts = allAccounts.filter((account) => !account.archivedAt);
  const filterAccounts = [...activeAccounts];

  if (effectiveAccountId) {
    const selected = allAccounts.find(
      (account) => account.id === effectiveAccountId,
    );
    if (selected && !filterAccounts.some((item) => item.id === selected.id)) {
      filterAccounts.push(selected);
    }
  }

  const rangeLabel = formatRangeLabel(period.from, period.to);
  const comparisonLabel = formatRangeLabel(
    period.previousFrom,
    period.previousTo,
  );

  // Explain every filter that was dropped, not just the first one.
  const droppedFilterNotice =
    !accountValid && !categoryValid
      ? "El enlace incluía una cuenta y una categoría que ya no están disponibles, así que se muestran todas las cuentas y se quitó el filtro de categoría."
      : !accountValid
        ? "El enlace incluía una cuenta que ya no está disponible, así que se muestran todas las cuentas."
        : !categoryValid
          ? "El enlace incluía una categoría que ya no está disponible, así que se quitó ese filtro."
          : null;

  const drillCategoryParam = drill
    ? drill.uncategorized
      ? "none"
      : (drill.categoryId ?? undefined)
    : undefined;
  const drillName = drill
    ? drill.uncategorized
      ? "Sin categoría"
      : (allCategories.find((category) => category.id === drill?.categoryId)
          ?.name ?? "Categoría")
    : undefined;
  const drillCategory: AnalyticsCategory | null = drill
    ? (analytics.categories.find((category) =>
        drill?.uncategorized ? category.id === null : category.id === drill?.categoryId,
      ) ?? null)
    : null;
  const drillTransactions = detail
    ? describeTransactions(detail.rows, allAccounts, allCategories)
    : [];

  const periodTotal = metricAmount(analytics.current, params.tipo);
  const hasAccounts = allAccounts.length > 0;
  const hasCurrentMovements = analytics.current.movements > 0;

  const widerPeriods: Array<{ preset: "90d" | "ano" | "ano-pasado"; label: string }> =
    [];
  if (period.preset !== "90d") {
    widerPeriods.push({ preset: "90d", label: "Ver últimos 90 días" });
  }
  if (period.preset !== "ano") {
    widerPeriods.push({ preset: "ano", label: "Ver este año" });
  }
  if (widerPeriods.length === 0) {
    widerPeriods.push({ preset: "ano-pasado", label: "Ver año anterior" });
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Métricas"
        description={`${rangeLabel} · comparable: ${comparisonLabel}`}
      />

      {!hasAccounts ? (
        <EmptyState
          title="Primero abre una cuenta"
          description="Las métricas se calculan a partir de tus movimientos. Cuando tengas una cuenta y registres el primer gasto, aquí aparecerán las tendencias, las categorías y las comparaciones."
          action={
            <Button
              render={<Link href="/cuentas" />}
              nativeButton={false}
            >
              Crear una cuenta
            </Button>
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            <PeriodSelector
              preset={period.preset}
              accountId={effectiveAccountId}
              metric={params.tipo}
              category={drillCategoryParam}
            />
            <MetricsFilters
              from={period.from}
              to={period.to}
              today={today}
              accountId={effectiveAccountId}
              accounts={filterAccounts}
              metric={params.tipo}
              category={drillCategoryParam}
              error={rangeError}
            />
          </div>

          {droppedFilterNotice && (
            <p className="text-xs leading-5 text-muted-foreground">
              {droppedFilterNotice}
            </p>
          )}

          <KpiCards
            current={analytics.current}
            previous={analytics.previous}
            days={period.days}
            comparisonLabel={comparisonLabel}
          />

          {!hasCurrentMovements ? (
            <EmptyState
              title="No hay movimientos en este período"
              description={
                analytics.previous.movements > 0
                  ? "El período anterior sí tiene movimientos; los indicadores de arriba los usan como referencia. Prueba una ventana más amplia."
                  : "Cuando registres un movimiento en este rango aparecerán aquí la evolución y las categorías. Prueba una ventana más amplia o registra un gasto."
              }
              action={
                <div className="flex flex-wrap gap-2">
                  {widerPeriods.map((option) => (
                    <Button
                      key={option.preset}
                      variant={option.preset === "90d" ? "default" : "outline"}
                      render={
                        <Link
                          href={metricsHref({
                            preset: option.preset,
                            accountId: effectiveAccountId,
                            metric: params.tipo,
                          })}
                        />
                      }
                      nativeButton={false}
                    >
                      {option.label}
                    </Button>
                  ))}
                </div>
              }
            />
          ) : (
            <>
              <section aria-labelledby="metrics-trend">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h2
                    id="metrics-trend"
                    className="text-base font-medium text-foreground"
                  >
                    Evolución
                  </h2>
                  <p className="text-xs text-muted-foreground">{rangeLabel}</p>
                </div>

                <div className="mt-3 rounded-xl border border-border bg-card p-4">
                  <TrendChart
                    series={analytics.series}
                    bucket={period.bucket}
                  />
                </div>
              </section>

              <CategoryBars
                categories={analytics.categories}
                metric={params.tipo}
                total={periodTotal}
                preset={period.preset}
                from={period.from}
                to={period.to}
                accountId={effectiveAccountId}
                selectedCategory={drillCategoryParam}
                rangeLabel={rangeLabel}
              />

              {drill && drillName && drillCategoryParam && (
                <CategoryDrill
                  categoryName={drillName}
                  category={drillCategory}
                  metric={params.tipo}
                  periodTotal={periodTotal}
                  series={analytics.categorySeries ?? []}
                  bucket={period.bucket}
                  preset={period.preset}
                  from={period.from}
                  to={period.to}
                  accountId={effectiveAccountId}
                  categoryParam={drillCategoryParam}
                  rangeLabel={rangeLabel}
                  comparisonLabel={comparisonLabel}
                  transactions={drillTransactions}
                  page={detail?.page ?? 1}
                  pageCount={detail?.pageCount ?? 1}
                  total={detail?.total ?? 0}
                />
              )}
            </>
          )}

          <p className="border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
            Las transferencias entre tus cuentas no cuentan como ingreso ni
            gasto. Las donaciones se muestran aparte de los gastos y sí restan
            del balance.
          </p>
        </>
      )}
    </div>
  );
}
