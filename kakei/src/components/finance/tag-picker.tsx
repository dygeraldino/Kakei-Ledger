"use client";

import {
  useId,
  useMemo,
  useState,
  useTransition,
  type KeyboardEvent,
} from "react";
import { Combobox } from "@base-ui/react/combobox";
import { Check, Plus, X } from "lucide-react";

import {
  MAX_TRANSACTION_TAGS,
  type TagSummary,
  type TransactionTag,
} from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { ensureTagAction } from "@/modules/tags/actions";

type TagOption = { id: string; name: string };

function normalized(name: string) {
  return name.trim().toLocaleLowerCase("es");
}

/**
 * Tags for the ledger form. Searching and creating share the same input: an
 * exact name that already exists is selected instead of duplicated, and a new
 * name is created (or restored, if archived) in place.
 */
export function TagPicker({
  tags,
  initialTags = [],
}: {
  tags: TagSummary[];
  initialTags?: TransactionTag[];
}) {
  const inputId = useId();
  const [selected, setSelected] = useState<TagOption[]>(() =>
    initialTags.map((tag) => ({ id: tag.id, name: tag.name })),
  );
  const [created, setCreated] = useState<TagOption[]>([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState<TagOption | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const options = useMemo(() => {
    const byId = new Map<string, TagOption>();
    for (const tag of tags) byId.set(tag.id, { id: tag.id, name: tag.name });
    for (const tag of created) byId.set(tag.id, tag);

    return Array.from(byId.values()).sort((a, b) =>
      a.name.localeCompare(b.name, "es"),
    );
  }, [tags, created]);

  const trimmedQuery = query.trim();
  const exactMatch = trimmedQuery
    ? (options.find(
        (tag) => normalized(tag.name) === normalized(trimmedQuery),
      ) ?? null)
    : null;
  const canCreate =
    trimmedQuery.length > 0 &&
    !exactMatch &&
    selected.length < MAX_TRANSACTION_TAGS &&
    !pending;

  function addTag(tag: TagOption) {
    setSelected((current) => {
      if (current.some((item) => item.id === tag.id)) return current;
      if (current.length >= MAX_TRANSACTION_TAGS) {
        setError(
          `Un movimiento puede llevar hasta ${MAX_TRANSACTION_TAGS} etiquetas.`,
        );
        return current;
      }
      return [...current, tag];
    });
    setQuery("");
    setError(null);
  }

  function createTag(name: string) {
    const clean = name.trim();
    if (!clean || pending) return;

    if (selected.length >= MAX_TRANSACTION_TAGS) {
      setError(
        `Un movimiento puede llevar hasta ${MAX_TRANSACTION_TAGS} etiquetas.`,
      );
      return;
    }

    startTransition(async () => {
      const result = await ensureTagAction(clean);

      if (result.status === "error") {
        setError(result.message);
        return;
      }

      const option = { id: result.tag.id, name: result.tag.name };
      setCreated((current) =>
        current.some((tag) => tag.id === option.id)
          ? current
          : [...current, option],
      );
      setSelected((current) =>
        current.some((tag) => tag.id === option.id)
          ? current
          : [...current, option],
      );
      setQuery("");
      setError(null);
      setOpen(false);
    });
  }

  function handleEnter(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;

    // The picker lives inside the ledger form: Enter must never submit it.
    event.preventDefault();
    if (event.nativeEvent.isComposing) return;

    if (highlighted) {
      addTag(highlighted);
      return;
    }

    if (exactMatch) {
      addTag(exactMatch);
      return;
    }

    if (trimmedQuery) createTag(trimmedQuery);
  }

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label
          htmlFor={inputId}
          className="text-[13px] leading-none font-medium text-foreground"
        >
          Etiquetas{" "}
          <span className="font-normal text-muted-foreground">(opcional)</span>
        </label>
        <span className="text-[11px] text-muted-foreground">
          {selected.length}/{MAX_TRANSACTION_TAGS}
        </span>
      </div>

      <Combobox.Root
        multiple
        items={options}
        value={selected}
        onValueChange={(value) => {
          if (value.length > MAX_TRANSACTION_TAGS) {
            setError(
              `Un movimiento puede llevar hasta ${MAX_TRANSACTION_TAGS} etiquetas.`,
            );
            return;
          }

          setSelected(value);
          setError(null);
        }}
        open={open}
        onOpenChange={setOpen}
        inputValue={query}
        onInputValueChange={(value) => {
          setQuery(value);
          setError(null);
        }}
        itemToStringLabel={(tag) => tag.name}
        itemToStringValue={(tag) => tag.id}
        isItemEqualToValue={(item, value) => item.id === value.id}
        onItemHighlighted={(tag) => setHighlighted(tag ?? null)}
      >
        <Combobox.InputGroup
          className={cn(
            "mt-1.5 flex min-h-10 w-full cursor-text flex-wrap items-center rounded-lg border border-input bg-transparent px-2 py-1.5 text-sm transition-colors",
            "focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20",
            error && "border-destructive",
          )}
        >
          <Combobox.Value>
            {(value: TagOption[]) => (
              <Combobox.Chips
                className="flex w-full flex-wrap items-center gap-1.5"
                aria-label="Etiquetas seleccionadas"
              >
                {value.map((tag) => (
                  <Combobox.Chip
                    key={tag.id}
                    className="inline-flex h-6 max-w-full items-center gap-1 rounded-full border border-border bg-muted/50 pr-0.5 pl-2 text-[11.5px] text-foreground outline-none focus-within:border-primary data-highlighted:border-primary"
                    aria-label={tag.name}
                    aria-description="Pulsa Retroceso o Suprimir para quitarla"
                  >
                    <span className="truncate">{tag.name}</span>
                    <Combobox.ChipRemove
                      className="grid size-5 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-border/70 hover:text-foreground"
                      aria-label={`Quitar ${tag.name}`}
                    >
                      <X className="size-3" aria-hidden="true" />
                    </Combobox.ChipRemove>
                  </Combobox.Chip>
                ))}

                <Combobox.Input
                  id={inputId}
                  placeholder={
                    value.length === 0
                      ? tags.length === 0
                        ? "Escribe y pulsa Enter para crear"
                        : "Buscar o crear una etiqueta"
                      : ""
                  }
                  className="h-6 min-w-28 flex-1 border-0 bg-transparent px-1 text-sm text-foreground outline-none placeholder:text-muted-foreground"
                  aria-describedby={
                    error ? `${inputId}-error` : `${inputId}-hint`
                  }
                  aria-invalid={Boolean(error)}
                  onKeyDown={handleEnter}
                />
              </Combobox.Chips>
            )}
          </Combobox.Value>
        </Combobox.InputGroup>

        <Combobox.Portal>
          <Combobox.Positioner className="z-50 outline-none" sideOffset={4}>
            <Combobox.Popup className="max-h-[min(var(--available-height),16rem)] w-[var(--anchor-width)] max-w-[var(--available-width)] overflow-y-auto overscroll-contain rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md">
              <Combobox.Empty>
                <p className="px-2 py-2 text-sm text-muted-foreground">
                  {trimmedQuery
                    ? "No hay coincidencias."
                    : "Aún no hay etiquetas. Escribe una para crearla."}
                </p>
              </Combobox.Empty>

              <Combobox.List>
                {(tag: TagOption) => (
                  <Combobox.Item
                    key={tag.id}
                    value={tag}
                    className="flex cursor-default items-center gap-2 rounded-sm px-2 py-2 text-sm text-foreground outline-none select-none data-highlighted:bg-muted data-selected:font-medium"
                  >
                    <span className="grid size-3.5 shrink-0 place-items-center text-primary">
                      <Combobox.ItemIndicator>
                        <Check className="size-3.5" aria-hidden="true" />
                      </Combobox.ItemIndicator>
                    </span>
                    <span className="truncate">{tag.name}</span>
                  </Combobox.Item>
                )}
              </Combobox.List>

              {canCreate && (
                <div className="mt-1 border-t border-border/70 pt-1">
                  <button
                    type="button"
                    onClick={() => createTag(trimmedQuery)}
                    className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm text-foreground outline-none hover:bg-muted focus-visible:bg-muted"
                  >
                    <Plus className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    Crear «{trimmedQuery}»
                  </button>
                </div>
              )}
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>

      <p id={`${inputId}-hint`} className="mt-1 text-[11px] text-muted-foreground">
        Busca o escribe un nombre nuevo; Enter lo crea. No aplican a
        transferencias.
      </p>
      <div id={`${inputId}-error`} aria-live="polite">
        {error && (
          <p className="mt-1 text-xs leading-5 text-destructive" role="alert">
            {error}
          </p>
        )}
      </div>

      {selected.map((tag) => (
        <input key={tag.id} type="hidden" name="tagIds" value={tag.id} />
      ))}
    </div>
  );
}
