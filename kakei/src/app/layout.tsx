import type { Metadata } from "next";
import localFont from "next/font/local";
import { Manrope, Spline_Sans_Mono } from "next/font/google";

import "./globals.css";

// Manrope: sustituta abierta de SoDoSans (ver DESIGN.md) para la voz latina.
const kakeiManrope = Manrope({
  variable: "--font-kakei-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

// Zen Kaku Gothic New, recortada a los dos kanji de la marca (家計). El
// recorte evita depender de una fuente CJK instalada en el sistema y pesa
// ~1 KB por peso, así que la marca se ve igual en todos los equipos.
const kakeiSans = localFont({
  src: [
    {
      path: "./fonts/zen-kaku-kakei-400.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/zen-kaku-kakei-700.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-kakei-sans",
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
    <html
      lang="es"
      className={`${kakeiManrope.variable} ${kakeiSans.variable} ${kakeiMono.variable}`}
    >
      <body className="min-h-dvh bg-background text-foreground">{children}</body>
    </html>
  );
}
