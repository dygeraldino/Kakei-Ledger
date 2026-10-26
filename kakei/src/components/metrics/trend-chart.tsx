"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  formatBucketLabel,
  formatBucketTick,
  type AnalyticsSeriesPoint,
} from "@/lib/domain/metrics";
import { formatCompactMoney, formatMoney } from "@/lib/domain/money";
import type { Bucket } from "@/lib/domain/periods";
import type { SupportedCurrency } from "@/lib/domain/types";

const seriesConfig = [
  { key: "expense", label: "Gastos", color: "var(--expense)" },
  { key: "income", label: "Ingresos", color: "var(--income)" },
  { key: "donation", label: "Donaciones", color: "var(--donation)" },
] as const;

type TooltipPayloadItem = {
  dataKey?: string | number;
  value?: number | string;
  name?: string;
};

function ChartTooltip({
  active,
  payload,
  label,
  bucket,
  currency,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
  bucket: Bucket;
  currency: SupportedCurrency;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-medium text-popover-foreground">
        {formatBucketLabel(String(label), bucket)}
      </p>
      <ul className="mt-1.5 space-y-0.5">
        {payload.map((item) => {
          const config = seriesConfig.find(
            (candidate) => candidate.key === item.dataKey,
          );

          return (
            <li
              key={String(item.dataKey)}
              className="flex items-center justify-between gap-4"
            >
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ backgroundColor: config?.color }}
                />
                {config?.label ?? item.name}
              </span>
              <span className="font-mono tabular-nums text-popover-foreground">
                {formatMoney(Number(item.value), currency)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function TrendChart({
  series,
  bucket,
  currency,
}: {
  series: AnalyticsSeriesPoint[];
  bucket: Bucket;
  currency: SupportedCurrency;
}) {
  const showDots = series.length <= 12;

  return (
    <figure className="min-w-0">
      <figcaption className="sr-only">
        Evolución por {bucket === "day" ? "día" : bucket === "week" ? "semana" : "mes"} de gastos, ingresos y donaciones. La tabla de datos está disponible justo debajo del gráfico.
      </figcaption>

      <div className="h-[280px] w-full min-w-0 sm:h-[340px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={series} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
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
              content={<ChartTooltip bucket={bucket} currency={currency} />}
              cursor={{ stroke: "var(--border)", strokeDasharray: "3 3" }}
            />
            <Legend
              verticalAlign="top"
              align="right"
              height={32}
              iconType="plainline"
              iconSize={12}
              wrapperStyle={{ fontSize: 11, paddingBottom: 8 }}
            />
            {seriesConfig.map((config) => (
              <Line
                key={config.key}
                type="monotone"
                dataKey={config.key}
                name={config.label}
                stroke={config.color}
                strokeWidth={2}
                strokeLinecap="round"
                animationDuration={650}
                animationEasing="ease-out"
                dot={showDots ? { r: 2.5, strokeWidth: 2 } : false}
                activeDot={{ r: 4, strokeWidth: 2 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <details className="mt-3">
        <summary className="cursor-pointer text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Ver tabla de datos
        </summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">
              Valores por {bucket === "day" ? "día" : bucket === "week" ? "semana" : "mes"}
            </caption>
            <thead className="sticky top-0 bg-card text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  Período
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Gastos
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Ingresos
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Donaciones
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
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums text-expense">
                    {formatMoney(point.expense, currency)}
                  </td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums text-income">
                    {formatMoney(point.income, currency)}
                  </td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums text-donation">
                    {formatMoney(point.donation, currency)}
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
