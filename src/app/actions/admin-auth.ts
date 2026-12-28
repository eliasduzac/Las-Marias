"use server";

import crypto from "crypto";
import { cookies } from "next/headers";

const ADMIN_COOKIE = "las_marias_admin_session";

function firmarToken(pin: string): string {
  const secret = process.env.ADMIN_SESSION_SECRET || pin;
  return crypto
    .createHmac("sha256", secret)
    .update("las-marias-admin-v1")
    .digest("hex");
}

function compararSeguro(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function verificarSesionAdmin(): Promise<boolean> {
  const pin = process.env.ADMIN_PIN;
  if (!pin) return false;
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE)?.value;
  if (!token) return false;
  return compararSeguro(token, firmarToken(pin));
}

export async function loginAdmin(
  pin: string
): Promise<{ ok: boolean; error?: string }> {
  const esperado = process.env.ADMIN_PIN;
  if (!esperado) {
    return { ok: false, error: "Falta configurar ADMIN_PIN en el servidor." };
  }
  if (!compararSeguro(pin.trim(), esperado)) {
    return { ok: false, error: "PIN de caja incorrecto." };
  }

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE, firmarToken(esperado), {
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