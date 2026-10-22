import type { Metadata } from "next";
import { Spline_Sans_Mono, Zen_Kaku_Gothic_New } from "next/font/google";

import "./globals.css";

const kakeiSans = Zen_Kaku_Gothic_New({
  variable: "--font-kakei-sans",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
});

const kakeiMono = Spline_Sans_Mono({
  variable: "--font-kakei-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Kakei — Libro de cuentas",
    template: "%s · Kakei",
  },
  description:
    "Un libro de cuentas personal para registrar gastos, ingresos y transferencias en pesos colombianos.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${kakeiSans.variable} ${kakeiMono.variable}`}>
      <body className="min-h-dvh bg-background text-foreground">{children}</body>
    </html>
  );
}
