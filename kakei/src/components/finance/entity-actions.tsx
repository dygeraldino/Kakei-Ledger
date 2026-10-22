"use client";

import { useEffect, useState, useTransition } from "react";
import { useActionState } from "react";
import { Pencil, Trash2 } from "lucide-react";

import { FieldError } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { IDLE_FORM_STATE } from "@/lib/action-state";
import { archiveCategoryAction, renameCategoryAction } from "@/modules/categories/actions";
import { archiveTagAction, renameTagAction } from "@/modules/tags/actions";

type EntityKind = "category" | "tag";

const copy: Record<
  EntityKind,
  { label: string; maxLength: number; renameHint: string }
> = {
  category: {
    label: "categoría",
    maxLength: 60,
    renameHint: "El nombre nuevo aparece en todos los movimientos que ya usan esta categoría.",
  },
  tag: {
    label: "etiqueta",
    maxLength: 40,
    renameHint: "El nombre nuevo aparece en todos los movimientos que ya usan esta etiqueta.",
  },
};

function RenameForm({
  kind,
  id,
  name,
  onDone,
}: {
  kind: EntityKind;
  id: string;
  name: string;
  onDone: () => void;
}) {
  const meta = copy[kind];
  const [state, action, pending] = useActionState(
    kind === "category" ? renameCategoryAction : renameTagAction,
    IDLE_FORM_STATE,
  );

  useEffect(() => {
    if (state.status === "success") onDone();
  }, [state.status, onDone]);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />

      <div>
        <Label htmlFor={`rename-${kind}-${id}`}>Nombre</Label>
        <Input
          id={`rename-${kind}-${id}`}
          name="name"
          defaultValue={name}
          autoFocus
          required
          maxLength={meta.maxLength}
          className="mt-1.5 h-10"
          aria-invalid={Boolean(state.fieldErrors?.name)}
        />
        <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
          {meta.renameHint}
        </p>
        <FieldError message={state.fieldErrors?.name?.[0]} />
        {state.status === "error" && !state.fieldErrors?.name && (
          <p className="mt-1.5 text-xs text-destructive" role="alert">
            {state.message}
          </p>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Guardar nombre"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function EntityActions({
  kind,
  id,
  name,
  archiveDescription,
}: {
  kind: EntityKind;
  id: string;
  name: string;
  archiveDescription: string;
}) {
  const meta = copy[kind];
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameKey, setRenameKey] = useState(0);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [archivePending, startArchive] = useTransition();

  function openRename(nextOpen: boolean) {
    setRenameOpen(nextOpen);
    if (nextOpen) setRenameKey((key) => key + 1);
  }

  function openArchive(nextOpen: boolean) {
    setArchiveOpen(nextOpen);
    if (!nextOpen) setArchiveError(null);
  }

  function confirmArchive() {
    setArchiveError(null);
    startArchive(async () => {
      const result =
        kind === "category"
          ? await archiveCategoryAction(id)
          : await archiveTagAction(id);

      if (result.status === "success") {
        setArchiveOpen(false);
      } else {
        setArchiveError(result.message ?? "No pudimos archivar. Inténtalo de nuevo.");
      }
    });
  }

  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-10 text-muted-foreground hover:text-foreground"
        onClick={() => openRename(true)}
        aria-label={`Renombrar ${meta.label} ${name}`}
        title={`Renombrar ${meta.label}`}
      >
        <Pencil aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-10 text-muted-foreground hover:text-destructive"
        onClick={() => openArchive(true)}
        aria-label={`Archivar ${meta.label} ${name}`}
        title={`Archivar ${meta.label}`}
      >
        <Trash2 aria-hidden="true" />
      </Button>

      <Dialog open={renameOpen} onOpenChange={openRename}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Renombrar {meta.label}</DialogTitle>
            <DialogDescription>
              {meta.label === "categoría"
                ? "Solo cambia el nombre. El tipo de la categoría no cambia."
                : "Solo cambia el nombre. Las etiquetas cruzan categorías."}
            </DialogDescription>
          </DialogHeader>

          <RenameForm
            key={renameKey}
            kind={kind}
            id={id}
            name={name}
            onDone={() => setRenameOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={archiveOpen} onOpenChange={openArchive}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Archivar {meta.label} «{name}»
            </DialogTitle>
            <DialogDescription>{archiveDescription}</DialogDescription>
          </DialogHeader>

          {archiveError && (
            <p className="text-xs leading-5 text-destructive" role="alert">
              {archiveError}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setArchiveOpen(false)}
              disabled={archivePending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmArchive}
              disabled={archivePending}
            >
              {archivePending ? "Archivando…" : `Archivar ${meta.label}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
