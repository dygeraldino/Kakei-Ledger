"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  categoryMetricLabels,
  formatBucketLabel,
  formatBucketTick,
  type AnalyticsSeriesPoint,
  type CategoryMetric,
} from "@/lib/domain/metrics";
import { formatCompactMoney, formatMoney } from "@/lib/domain/money";
import type { Bucket } from "@/lib/domain/periods";
import type { SupportedCurrency } from "@/lib/domain/types";

const metricConfig: Record<
  CategoryMetric,
  { key: "expense" | "income" | "donation"; color: string }
> = {
  gastos: { key: "expense", color: "var(--expense)" },
  ingresos: { key: "income", color: "var(--income)" },
  donaciones: { key: "donation", color: "var(--donation)" },
};

type TooltipPayloadItem = {
  value?: number | string;
};

function ChartTooltip({
  active,
  payload,
  label,
  bucket,
  labelText,
  color,
  currency,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
  bucket: Bucket;
  labelText: string;
  color: string;
  currency: SupportedCurrency;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-medium text-popover-foreground">
        {formatBucketLabel(String(label), bucket)}
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-muted-foreground">
        <span
          aria-hidden="true"
          className="size-2 rounded-full"
          style={{ backgroundColor: color }}
        />
        {labelText}
        <span className="ml-2 font-mono tabular-nums text-popover-foreground">
          {formatMoney(Number(payload[0]?.value), currency)}
        </span>
      </p>
    </div>
  );
}

export function CategoryTrendChart({
  series,
  bucket,
  metric,
  categoryName,
  currency,
}: {
  series: AnalyticsSeriesPoint[];
  bucket: Bucket;
  metric: CategoryMetric;
  categoryName: string;
  currency: SupportedCurrency;
}) {
  const config = metricConfig[metric];
  const labelText = `Total de ${categoryMetricLabels[metric].toLowerCase()}`;

  return (
    <figure className="min-w-0">
      <figcaption className="sr-only">
        Evolución de {categoryName} ({categoryMetricLabels[metric].toLowerCase()}) por {bucket === "day" ? "día" : bucket === "week" ? "semana" : "mes"}. La tabla de datos está justo debajo.
      </figcaption>

      <div className="h-[260px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--border)"
              strokeOpacity={0.8}
              vertical={false}
            />
            <XAxis
              dataKey="start"
              tickFormatter={(value) => formatBucketTick(String(value), bucket)}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              minTickGap={24}
              interval="preserveStartEnd"
            />
            <YAxis
              tickFormatter={(value) => formatCompactMoney(Number(value), currency)}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={64}
              allowDecimals={false}
            />
            <Tooltip
              content={
                <ChartTooltip
                  bucket={bucket}
                  labelText={labelText}
                  color={config.color}
                  currency={currency}
                />
              }
              cursor={{ stroke: "var(--border)", strokeDasharray: "3 3" }}
            />
            <Line
              type="monotone"
              dataKey={config.key}
              name={categoryMetricLabels[metric]}
              stroke={config.color}
              strokeWidth={2}
              strokeLinecap="round"
              animationDuration={650}
              animationEasing="ease-out"
              dot={series.length <= 16 ? { r: 2.5, strokeWidth: 2 } : false}
              activeDot={{ r: 4, strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <details className="mt-3">
        <summary className="cursor-pointer text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Ver tabla de datos
        </summary>
        <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-card text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  Período
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  {categoryMetricLabels[metric]}
                </th>
              </tr>
            </thead>
            <tbody>
              {series.map((point) => (
                <tr key={point.start} className="border-t border-border/70">
                  <th
                    scope="row"
                    className="px-3 py-1.5 font-normal text-muted-foreground"
                  >
                    {formatBucketLabel(point.start, bucket)}
                  </th>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                    {formatMoney(point[config.key], currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
