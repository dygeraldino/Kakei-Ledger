import { LogOut } from "lucide-react";

import { Brand } from "@/components/brand";
import { MobileNav, SidebarNav } from "@/components/app-nav";
import { RefreshButton } from "@/components/refresh-button";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/modules/auth/actions";

export function AppShell({
  email,
  children,
}: {
  email: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col bg-sidebar text-sidebar-foreground lg:flex">
        <div className="px-5 py-6">
          <Brand tone="light" />
        </div>

        <div className="flex-1 py-2">
          <SidebarNav />
        </div>

        <div className="border-t border-sidebar-border px-4 py-4">
          <p className="px-2 text-[10px] font-medium tracking-[0.16em] text-sidebar-foreground/75 uppercase">
            Sesión
          </p>
          <div className="mt-2 flex items-center gap-2.5 px-2">
            <span
              className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-semibold text-sidebar-primary"
              aria-hidden="true"
            >
              {(email ?? "K").charAt(0).toUpperCase()}
            </span>
            <p className="min-w-0 truncate text-xs text-sidebar-foreground/85">
              {email ?? "Sesión activa"}
            </p>
          </div>
          <form action={signOutAction} className="mt-3">
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="w-full justify-start text-sidebar-foreground/85 hover:bg-white/[0.08] hover:text-sidebar-primary"
            >
              <LogOut aria-hidden="true" />
              Cerrar sesión
            </Button>
          </form>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-sm lg:hidden">
        <Brand compact />
        <div className="flex items-center gap-1">
          <RefreshButton className="text-muted-foreground hover:text-foreground" />
          <form action={signOutAction}>
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              aria-label="Cerrar sesión"
            >
              <LogOut aria-hidden="true" />
            </Button>
          </form>
        </div>
      </header>

      <main className="lg:pl-[248px]">
        <div className="mx-auto w-full max-w-[1180px] px-4 py-7 pb-28 sm:px-6 lg:px-10 lg:py-12 lg:pb-14">
          {children}
        </div>
      </main>

      <MobileNav />
    </div>
  );
}
