import { Tag } from "lucide-react";

import { EntityActions } from "@/components/finance/entity-actions";
import { NewTagForm } from "@/components/finance/new-tag-form";
import type { TagSummary } from "@/lib/domain/types";

function usageLabel(tag: TagSummary): string {
  if (tag.movements === 0) return "Sin movimientos";
  if (tag.movements === 1) return "1 movimiento";
  return `${tag.movements} movimientos`;
}

function archiveDescription(tag: TagSummary): string {
  const kept =
    tag.movements === 0
      ? "No tiene movimientos."
      : tag.movements === 1
        ? "El movimiento que ya la usa seguirá mostrando su nombre."
        : `Los ${tag.movements} movimientos que ya la usan seguirán mostrando su nombre.`;

  return `${kept} Dejará de aparecer al registrar movimientos. Para recuperarla, crea una etiqueta con el mismo nombre.`;
}

export function TagPanel({ tags }: { tags: TagSummary[] }) {
  return (
    <section className="rounded-lg border border-border bg-card shadow-kcard p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
          <Tag className="size-4 text-primary" strokeWidth={1.8} aria-hidden="true" />
          Etiquetas
        </h2>
        <span className="rounded-full border border-border px-2 py-0.5 text-[10.5px] text-muted-foreground">
          {tags.length === 1 ? "1 etiqueta" : `${tags.length} etiquetas`}
        </span>
      </div>

      <p className="mt-2 max-w-2xl text-[13px] leading-6 text-muted-foreground">
        Cruzan categorías: «Madre», «Bus», «Taxi». Un movimiento puede llevar
        varias. No aplican a transferencias.
      </p>

      <NewTagForm />

      {tags.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed border-border px-4 py-6">
          <p className="text-sm text-muted-foreground">
            Aún no hay etiquetas. Crea la primera para agrupar movimientos que
            comparten algo, aunque sean de categorías distintas.
          </p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-border/70 border-t border-border/70">
          {tags.map((tag) => (
            <li
              key={tag.id}
              className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-2.5"
            >
              <span className="inline-flex h-6 w-fit max-w-full items-center rounded-full border border-border px-2 text-[11.5px] text-foreground">
                <span className="truncate">{tag.name}</span>
              </span>
              <span className="shrink-0 text-[11px] text-muted-foreground">
                {usageLabel(tag)}
              </span>
              <EntityActions
                kind="tag"
                id={tag.id}
                name={tag.name}
                archiveDescription={archiveDescription(tag)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
