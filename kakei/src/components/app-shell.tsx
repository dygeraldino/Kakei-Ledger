import { LogOut } from "lucide-react";

import { Brand } from "@/components/brand";
import { MobileNav, SidebarNav } from "@/components/app-nav";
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
        <div className="px-6 py-6">
          <Brand tone="light" />
        </div>

        <div className="flex-1 py-2">
          <SidebarNav />
        </div>

        <div className="border-t border-sidebar-border p-4">
          <p className="truncate px-2 text-xs text-sidebar-foreground/55">
            {email ?? "Sesión activa"}
          </p>
          <form action={signOutAction} className="mt-1">
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="w-full justify-start text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-primary"
            >
              <LogOut aria-hidden="true" />
              Cerrar sesión
            </Button>
          </form>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-background px-4 lg:hidden">
        <Brand compact />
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
      </header>

      <main className="lg:pl-[248px]">
        <div className="mx-auto w-full max-w-[1180px] px-4 py-6 pb-24 sm:px-6 lg:px-10 lg:py-10 lg:pb-12">
          {children}
        </div>
      </main>

      <MobileNav />
    </div>
  );
}
