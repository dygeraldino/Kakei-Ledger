import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { CategoryMetric } from "@/lib/domain/metrics";
import type { AccountBalance } from "@/lib/domain/types";

export function MetricsFilters({
  from,
  to,
  today,
  accountId,
  accounts,
  metric,
  category,
  currency,
  error,
}: {
  from: string;
  to: string;
  today: string;
  accountId?: string;
  accounts: AccountBalance[];
  metric: CategoryMetric;
  category?: string;
  currency?: string;
  error?: string;
}) {
  return (
    <section
      aria-label="Filtros de métricas"
      className="rounded-lg border border-border bg-card shadow-kcard p-4"
    >
      <form
        method="get"
        action="/metricas"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,15rem)_auto] lg:items-end"
      >
        {/* Applying the form always means a custom range. */}
        <input type="hidden" name="p" value="custom" />
        <input type="hidden" name="tipo" value={metric} />
        {category && <input type="hidden" name="cat" value={category} />}
        {currency && <input type="hidden" name="moneda" value={currency} />}

        <div className="space-y-1.5">
          <Label htmlFor="metrics-desde">Desde</Label>
          <Input
            id="metrics-desde"
            name="desde"
            type="date"
            defaultValue={from}
            max={today}
            required
            className="h-10"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="metrics-hasta">Hasta</Label>
          <Input
            id="metrics-hasta"
            name="hasta"
            type="date"
            defaultValue={to}
            max={today}
            required
            className="h-10"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="metrics-cuenta">Cuenta</Label>
          <NativeSelect
            id="metrics-cuenta"
            name="cta"
            defaultValue={accountId ?? ""}
          >
            <option value="">Todas las cuentas</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
                {account.archivedAt ? " (cerrada)" : ""}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className="flex gap-2">
          <Button type="submit" className="h-10">
            Aplicar
          </Button>
          <Button
            variant="ghost"
            /* An explicit period, not the bare default: "Restablecer"
               records "mes" as the period to come back to. */
            render={<Link href="/metricas?p=mes" />}
            nativeButton={false}
            className="h-10"
          >
            Restablecer
          </Button>
        </div>
      </form>

      {error && (
        <p role="alert" className="mt-3 text-xs text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
