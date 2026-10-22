import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getCurrentSession } from "@/lib/auth";

import { LoginScreen } from "./login-screen";

export const metadata: Metadata = {
  title: "Entrar",
};

export default async function LoginPage() {
  const session = await getCurrentSession();
  if (session.userId) redirect("/");

  return <LoginScreen />;
}
