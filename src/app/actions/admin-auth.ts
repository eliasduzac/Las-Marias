"use server";

import { cookies } from "next/headers";

const ADMIN_COOKIE = "las_marias_admin_session";

function expectedToken(): string {
  const pin = process.env.ADMIN_PIN || "";
  return Buffer.from(`las-marias-admin:${pin}`).toString("base64");
}

export async function verificarSesionAdmin(): Promise<boolean> {
  if (!process.env.ADMIN_PIN) return false;
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE)?.value;
  return Boolean(token && token === expectedToken());
}

export async function loginAdmin(
  pin: string
): Promise<{ ok: boolean; error?: string }> {
  if (!process.env.ADMIN_PIN) {
    return { ok: false, error: "Falta configurar ADMIN_PIN en el servidor." };
  }
  if (pin.trim() !== process.env.ADMIN_PIN) {
    return { ok: false, error: "PIN de caja incorrecto." };
  }

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE, expectedToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });

  return { ok: true };
}

export async function logoutAdmin(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE);
}