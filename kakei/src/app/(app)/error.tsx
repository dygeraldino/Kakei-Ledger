"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CircleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <span
        className="mx-auto grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive"
        aria-hidden="true"
      >
        <CircleAlert className="size-6" />
      </span>

      <h1 className="mt-5 text-2xl font-semibold tracking-[-0.025em] text-foreground">
        No pudimos abrir esta página
      </h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Puede ser un problema temporal al leer tu libro. Inténtalo de nuevo; tus
        datos siguen guardados.
      </p>

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button onClick={() => retry()}>Intentar de nuevo</Button>
        <Button variant="outline" render={<Link href="/" />} nativeButton={false}>
          Volver al resumen
        </Button>
      </div>
    </div>
  );
}
