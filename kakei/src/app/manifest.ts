import type { MetadataRoute } from "next";

// PWA manifest: la app es instalable pero sin service worker. Kakei depende de
// la sesión de Supabase y de datos RLS frescos; cachear rutas dinámicas en
// offline es riesgo de libro vencido para cero beneficio single-user.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kakei — Libro de cuentas",
    short_name: "Kakei",
    description:
      "Un libro de cuentas personal para registrar gastos, ingresos y transferencias en pesos colombianos.",
    start_url: "/",
    display: "standalone",
    background_color: "#f2f0eb",
    theme_color: "#1e3932",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/icon-maskable.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
