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
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
          <span
            className={cn("size-2 rounded-[1px]", kindDot[kind])}
            aria-hidden="true"
          />
          {categoryKindLabels[kind]}
        </h2>
        <span className="text-xs text-muted-foreground">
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
              className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-1.5"
            >
              <span className="truncate text-sm text-foreground">
                {category.name}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {usageLabel(category)}
              </span>
              <EntityActions
                kind="category"
                id={category.id}
                name={category.name}
                archiveDescription={archiveDescription(category)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
