"use server";

import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { verificarSesionAdmin } from "@/app/actions/admin-auth";

export interface ProductoCaja {
  id: string;
  nombre: string;
  precio: number;
  categoria: string | null;
}

export async function obtenerProductosCaja(): Promise<{
  ok: boolean;
  productos?: ProductoCaja[];
  error?: string;
}> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) {
    return { ok: false, error: "Sesión de caja no autorizada." };
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("productos")
    .select("id, nombre, precio, categoria")
    .eq("disponible", true)
    .order("nombre", { ascending: true });

  if (error) {
    return { ok: false, error: "No se pudieron cargar los productos." };
  }

  return { ok: true, productos: data ?? [] };
}

export async function registrarMovimientoCaja(input: {
  clienteId: string;
  tipo: "compra" | "canje" | "ajuste";
  montoArs: number;
  puntos: number;
  medioPago: "efectivo" | "banco_provincia" | "canje_100";
  nota?: string;
}): Promise<{ ok: boolean; nuevoSaldo?: number; error?: string }> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) {
    return { ok: false, error: "Sesión de caja no autorizada." };
  }

  if (!Number.isInteger(input.puntos) || input.puntos === 0) {
    return {
      ok: false,
      error: "La cantidad de puntos debe ser un entero distinto de cero.",
    };
  }

  const notaFinal = [
    `medio:${input.medioPago}`,
    input.nota?.trim() || "",
  ]
    .filter(Boolean)
    .join(" | ");

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("registrar_movimiento_puntos", {
    p_cliente_id: input.clienteId,
    p_tipo: input.tipo,
    p_monto_ars: Math.max(0, Number(input.montoArs) || 0),
    p_puntos: input.puntos,
    p_nota: notaFinal,
  });

  if (error) {
    return {
      ok: false,
      error: error.message || "No se pudo registrar el movimiento.",
    };
  }

  const fila = Array.isArray(data) ? data[0] : data;
  return { ok: true, nuevoSaldo: fila?.nuevo_saldo };
}