import Link from "next/link";

import type { SupportedCurrency } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

/**
 * The currency a view is showing. Server-rendered links instead of a client
 * `<select>`, so the choice lives in the URL and works without JavaScript.
 * Nothing here ever adds two currencies: it only switches which one is shown.
 */
export function CurrencyTabs({
  currencies,
  selected,
  hrefFor,
  label = "Moneda",
  tone = "default",
}: {
  currencies: SupportedCurrency[];
  selected: SupportedCurrency;
  hrefFor: (currency: SupportedCurrency) => string;
  label?: string;
  tone?: "default" | "onDark";
}) {
  if (currencies.length < 2) {
    return null;
  }

  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-1">
        {currencies.map((currency) => {
          const active = currency === selected;

          return (
            <li key={currency}>
              <Link
                href={hrefFor(currency)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-7 items-center rounded-full border px-2.5 font-mono text-[11px] tracking-wide transition-colors focus-visible:ring-2 focus-visible:outline-none",
                  tone === "onDark"
                    ? active
                      ? "border-transparent bg-sidebar-primary font-semibold text-sidebar-primary-foreground focus-visible:ring-sidebar-foreground/50"
                      : "border-sidebar-border text-sidebar-foreground/85 hover:border-sidebar-foreground/50 hover:text-sidebar-foreground focus-visible:ring-sidebar-foreground/50"
                    : active
                      ? "border-primary bg-primary font-semibold text-primary-foreground focus-visible:ring-ring/50"
                      : "border-border bg-card text-muted-foreground hover:border-ring/40 hover:text-foreground focus-visible:ring-ring/50",
                )}
              >
                {currency}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
