import type { Metadata } from "next";
import Link from "next/link";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "No pudimos confirmar tu correo",
};

export default function AuthErrorPage() {
  return (
    <main className="flex min-h-dvh flex-col bg-background px-5 py-6 sm:px-8">
      <Brand />

      <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-12">
        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-foreground">
          No pudimos confirmar tu correo
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          El enlace ya se usó o expiró. Entra con tu correo y contraseña; si la
          cuenta sigue sin confirmar, crea la cuenta otra vez con los mismos
          datos para recibir un correo nuevo.
        </p>

        <Button
          className="mt-6 h-11 w-full"
          render={<Link href="/login" />}
          nativeButton={false}
        >
          Ir a entrar
        </Button>
      </div>
    </main>
  );
}
