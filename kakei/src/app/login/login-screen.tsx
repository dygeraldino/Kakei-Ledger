"use client";

import { useState } from "react";

import { Brand } from "@/components/brand";
import { AuthForm } from "./auth-form";

type AuthMode = "signin" | "signup";

const copy: Record<
  AuthMode,
  { title: string; description: string; action: string }
> = {
  signin: {
    title: "Entra a tu libro",
    description:
      "Tu resumen, tus cuentas y tus movimientos están donde los dejaste.",
    action: "Entrar",
  },
  signup: {
    title: "Abre tu libro",
    description:
      "Empieza con una cuenta y registra el primer movimiento cuando quieras.",
    action: "Crear cuenta",
  },
};

export function LoginScreen() {
  const [mode, setMode] = useState<AuthMode>("signin");
  const current = copy[mode];

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex lg:flex-col">
        <Brand tone="light" />

        <div className="relative z-10 my-auto max-w-xl py-16">
          <h1 className="text-[clamp(2.75rem,4.5vw,4.5rem)] leading-[0.98] font-semibold tracking-[-0.045em] text-sidebar-primary">
            Cada peso,
            <br />
            en su sitio.
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-sidebar-foreground/70">
            Un libro de cuentas para el dinero de todos los días. Registra lo
            que entra y lo que sale, y deja que los saldos se calculen solos.
          </p>

          <ul className="mt-10 space-y-3 border-t border-sidebar-border pt-6 text-sm text-sidebar-foreground/65">
            <li className="flex gap-3">
              <span
                className="mt-2 size-1 shrink-0 rounded-[1px] bg-stamp"
                aria-hidden="true"
              />
              Cuentas, gastos, ingresos, donaciones, transferencias y cambios de
              divisas.
            </li>
            <li className="flex gap-3">
              <span
                className="mt-2 size-1 shrink-0 rounded-[1px] bg-stamp"
                aria-hidden="true"
              />
              Saldos derivados de tus movimientos, nunca de un número guardado.
            </li>
            <li className="flex gap-3">
              <span
                className="mt-2 size-1 shrink-0 rounded-[1px] bg-stamp"
                aria-hidden="true"
              />
              Cada cuenta en su moneda, sin conversiones ni supuestos.
            </li>
          </ul>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-sidebar-border pt-4 text-xs text-sidebar-foreground/45">
          <span>Kakei · Libro de cuentas</span>
          <span className="font-mono">COP</span>
        </div>

        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -bottom-24 select-none text-[24rem] leading-none font-semibold text-paper/[0.04]"
        >
          家計
        </span>
      </section>

      <section className="flex min-h-dvh flex-col bg-background px-5 py-6 sm:px-8 lg:px-12">
        <div className="lg:hidden">
          <Brand />
        </div>

        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-12">
          <div className="flex gap-1 border-b border-border">
            <button
              type="button"
              onClick={() => setMode("signin")}
              aria-pressed={mode === "signin"}
              className={`relative pb-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${
                mode === "signin"
                  ? "font-medium text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Entrar
              {mode === "signin" && (
                <span
                  className="absolute inset-x-0 -bottom-px h-0.5 bg-stamp"
                  aria-hidden="true"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMode("signup")}
              aria-pressed={mode === "signup"}
              className={`relative ml-6 pb-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${
                mode === "signup"
                  ? "font-medium text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Crear cuenta
              {mode === "signup" && (
                <span
                  className="absolute inset-x-0 -bottom-px h-0.5 bg-stamp"
                  aria-hidden="true"
                />
              )}
            </button>
          </div>

          <div className="mt-8">
            <h2 className="text-2xl font-semibold tracking-[-0.025em] text-foreground">
              {current.title}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {current.description}
            </p>
          </div>

          <AuthForm key={mode} mode={mode} />
        </div>

        <p className="mx-auto w-full max-w-[400px] text-xs text-muted-foreground lg:hidden">
          Kakei · Libro de cuentas
        </p>
      </section>
    </main>
  );
}
