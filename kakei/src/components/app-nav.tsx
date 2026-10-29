"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpenText,
  ChartColumn,
  Landmark,
  ReceiptText,
  Tags,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { RefreshButton } from "@/components/refresh-button";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

const navItems: NavItem[] = [
  { href: "/", label: "Resumen", icon: BookOpenText },
  { href: "/movimientos", label: "Movimientos", icon: ReceiptText },
  { href: "/cuentas", label: "Cuentas", icon: Landmark },
  { href: "/categorias", label: "Categorías", icon: Tags },
  { href: "/metricas", label: "Métricas", icon: ChartColumn },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function SidebarNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Navegación principal" className="px-3">
      <div className="flex items-center justify-between gap-2 pr-3 pb-2 pl-6">
        <p className="text-[10px] font-medium tracking-[0.16em] text-sidebar-foreground/75 uppercase">
          Tu libro
        </p>
        <RefreshButton
          size="icon-xs"
          className="text-sidebar-foreground/60 hover:bg-white/[0.08] hover:text-sidebar-primary"
        />
      </div>
      <ul className="space-y-0.5">
        {navItems.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-10 items-center gap-3 rounded-lg pr-3 pl-4 text-[13.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring/60",
                  active
                    ? "bg-white/[0.09] font-semibold text-sidebar-primary"
                    : "text-sidebar-foreground/75 hover:bg-white/[0.05] hover:text-sidebar-primary",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-1/2 left-0 h-4 w-[3px] -translate-y-1/2 rounded-full bg-accent transition-opacity",
                    active ? "opacity-100" : "opacity-0",
                  )}
                />
                <Icon
                  className="size-[17px]"
                  strokeWidth={active ? 2 : 1.7}
                  aria-hidden="true"
                />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid h-[68px] grid-cols-5">
        {navItems.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;

          return (
            <li key={item.href} className="min-w-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-full flex-col items-center justify-center gap-1 px-0.5 text-[10px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring/60",
                  active
                    ? "font-semibold text-sidebar-primary"
                    : "text-sidebar-foreground/85 hover:text-sidebar-foreground",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-x-0 top-0 mx-auto h-[2px] w-7 rounded-b-full bg-accent transition-opacity",
                    active ? "opacity-100" : "opacity-0",
                  )}
                />
                <Icon
                  className="size-[19px]"
                  strokeWidth={active ? 2 : 1.7}
                  aria-hidden="true"
                />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
