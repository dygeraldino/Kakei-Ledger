import { EntityActions } from "@/components/finance/entity-actions";
import { NewCategoryForm } from "@/components/finance/new-category-form";
import { categoryKindLabels } from "@/lib/domain/labels";
import type { CategoryKind, CategorySummary } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const kindDot: Record<CategoryKind, string> = {
  income: "bg-income",
  expense: "bg-expense",
};

function usageLabel(category: CategorySummary): string {
  if (category.movements === 0) return "Sin movimientos";
  if (category.movements === 1) return "1 movimiento";
  return `${category.movements} movimientos`;
}

function archiveDescription(category: CategorySummary): string {
  const kept =
    category.movements === 0
      ? "No tiene movimientos."
      : category.movements === 1
        ? "El movimiento que ya la usa seguirá mostrando su nombre."
        : `Los ${category.movements} movimientos que ya la usan seguirán mostrando su nombre.`;

  return `${kept} Dejará de aparecer al registrar movimientos. Para recuperarla, crea una categoría con el mismo nombre.`;
}

export function CategoryPanel({
  kind,
  categories,
}: {
  kind: CategoryKind;
  categories: CategorySummary[];
}) {
  return (
    <section className="rounded-lg border border-border bg-card shadow-kcard p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
          <span
            className={cn("size-2 rounded-full", kindDot[kind])}
            aria-hidden="true"
          />
          {categoryKindLabels[kind]}
        </h2>
        <span className="rounded-full border border-border px-2 py-0.5 text-[10.5px] text-muted-foreground">
          {categories.length === 1
            ? "1 categoría"
            : `${categories.length} categorías`}
        </span>
      </div>

      <NewCategoryForm kind={kind} />

      {categories.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed border-border px-4 py-6">
          <p className="text-sm text-muted-foreground">
            Aún no hay categorías de {categoryKindLabels[kind].toLowerCase()}.
            Crea la primera para clasificar tus movimientos.
          </p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-border/70 border-t border-border/70">
          {categories.map((category) => (
            <li
              key={category.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
            >
              <span className="col-start-1 row-start-1 truncate text-[13.5px] text-foreground">
                {category.name}
              </span>
              <span className="col-start-1 row-start-2 text-[11px] text-muted-foreground sm:col-start-2 sm:row-start-1">
                {usageLabel(category)}
              </span>
              <div className="col-start-2 row-span-2 row-start-1 sm:col-start-3 sm:row-span-1">
                <EntityActions
                  kind="category"
                  id={category.id}
                  name={category.name}
                  archiveDescription={archiveDescription(category)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
