"use server";

import crypto from "crypto";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { verificarSesionAdmin } from "@/app/actions/admin-auth";
import { normalizarModeloTarjeta, type ClienteResumen } from "@/lib/fidelidad-utils";

export interface PedidoQrResuelto {
  codigoCorto: string;
  estado: "pendiente" | "cobrado" | "vencido";
  cliente: ClienteResumen | null;
  cantidades: Record<string, number>;
  totalCalculado: number;
  resumenItems: string;
}

export async function crearPedidoQrCompartible(input: {
  cantidades: Record<string, number>;
  qrToken?: string | null;
  codigoSocio?: string | null;
}): Promise<{
  ok: boolean;
  codigoCorto?: string;
  totalEstimado?: number;
  error?: string;
}> {
  const entradas = Object.entries(input.cantidades)
    .map(([id, cant]) => [id.trim(), Math.floor(Number(cant) || 0)] as const)
    .filter(([, cant]) => cant > 0);

  if (entradas.length === 0) {
    return { ok: false, error: "El carrito está vacío." };
  }

  const supabase = getSupabaseAdmin();
  const ids = entradas.map(([id]) => id);

  const { data: productosDb, error: errProd } = await supabase
    .from("productos")
    .select("id, nombre, precio, disponible")
    .in("id", ids);

  if (errProd || !productosDb) {
    return { ok: false, error: "No se pudieron validar los productos." };
  }

  const mapaProd = new Map(productosDb.map((p) => [p.id, p]));
  const itemsLimpios: Record<string, number> = {};
  let totalEstimado = 0;

  for (const [id, cant] of entradas) {
    const prod = mapaProd.get(id);
    if (!prod || !prod.disponible) {
      return {
        ok: false,
        error: `El producto ${prod?.nombre || "seleccionado"} ya no está disponible.`,
      };
    }
    itemsLimpios[id] = cant;
    totalEstimado += Number(prod.precio) * cant;
  }

  let clienteId: string | null = null;
  const tokenLimpio = (input.qrToken || "").replace(/^LASMARIAS:/i, "").trim();

  if (tokenLimpio) {
    const { data: cliByToken } = await supabase
      .from("clientes")
      .select("id")
      .eq("qr_token", tokenLimpio)
      .maybeSingle();
    if (cliByToken) clienteId = cliByToken.id;
  }

  if (!clienteId && input.codigoSocio) {
    const cod = Number(String(input.codigoSocio).replace(/\D/g, ""));
    if (Number.isFinite(cod) && cod > 0) {
      const { data: cliByCod } = await supabase
        .from("clientes")
        .select("id")
        .eq("codigo_socio", cod)
        .maybeSingle();
      if (cliByCod) clienteId = cliByCod.id;
    }
  }

  const codigoCorto = `lm_${crypto.randomBytes(4).toString("hex")}`;

  const { error: errIns } = await supabase.from("pedidos_qr").insert({
    codigo_corto: codigoCorto,
    cliente_id: clienteId,
    items_json: itemsLimpios,
    total_estimado: totalEstimado,
    estado: "pendiente",
  });

  if (errIns) {
    return { ok: false, error: "No se pudo generar el link compartible." };
  }

  return { ok: true, codigoCorto, totalEstimado };
}

export async function resolverPedidoCompartidoAdmin(
  codigoOrPayload: string
): Promise<{ ok: boolean; pedido?: PedidoQrResuelto; error?: string }> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) {
    return { ok: false, error: "Sesión de caja no autorizada." };
  }

  const limpio = codigoOrPayload.trim();
  if (!limpio) {
    return { ok: false, error: "Código de pedido vacío." };
  }

  const supabase = getSupabaseAdmin();

  const { data: pedidoRow } = await supabase
    .from("pedidos_qr")
    .select("codigo_corto, cliente_id, items_json, total_estimado, estado, expira_en")
    .eq("codigo_corto", limpio)
    .maybeSingle();

  if (!pedidoRow) {
    return { ok: false, error: "Pedido no encontrado." };
  }

  const vencido = new Date(pedidoRow.expira_en).getTime() <= Date.now();
  if (vencido && pedidoRow.estado === "pendiente") {
    await supabase
      .from("pedidos_qr")
      .update({ estado: "vencido" })
      .eq("codigo_corto", pedidoRow.codigo_corto);
    return { ok: false, error: "Este link de pedido venció." };
  }

  if (pedidoRow.estado === "cobrado") {
    return { ok: false, error: "Este pedido ya fue cobrado en caja." };
  }

  const cantidades: Record<string, number> = {};
  if (pedidoRow.items_json && typeof pedidoRow.items_json === "object") {
    for (const [id, cant] of Object.entries(
      pedidoRow.items_json as Record<string, unknown>
    )) {
      const n = Math.floor(Number(cant) || 0);
      if (id && n > 0) cantidades[id] = n;
    }
  }

  const ids = Object.keys(cantidades);
  let totalCalculado = Number(pedidoRow.total_estimado) || 0;
  const resumenPartes: string[] = [];

  if (ids.length > 0) {
    const { data: prods } = await supabase
      .from("productos")
      .select("id, nombre, precio")
      .in("id", ids);

    let recalculado = 0;
    for (const p of prods ?? []) {
      const cant = cantidades[p.id] || 0;
      if (cant > 0) {
        recalculado += Number(p.precio) * cant;
        resumenPartes.push(`${cant}x ${p.nombre}`);
      }
    }
    if (recalculado > 0) totalCalculado = recalculado;
  }

  let cliente: ClienteResumen | null = null;
  if (pedidoRow.cliente_id) {
    const { data: cli } = await supabase
      .from("clientes")
      .select(
        "id, codigo_socio, qr_token, dni, nombre, apellido, email, puntos_actuales, puntos_historico, modelo_tarjeta"
      )
      .eq("id", pedidoRow.cliente_id)
      .maybeSingle();

    if (cli) {
      const puntosActuales = Math.max(0, Number(cli.puntos_actuales) || 0);
      cliente = {
        id: cli.id,
        codigo_socio: cli.codigo_socio,
        qr_token: cli.qr_token,
        dni: cli.dni,
        nombre: cli.nombre ?? "",
        apellido: cli.apellido ?? "",
        email: cli.email,
        puntos_actuales: puntosActuales,
        puntos_historico: Math.max(
          puntosActuales,
          Number(cli.puntos_historico ?? puntosActuales) || 0
        ),
        modelo_tarjeta: normalizarModeloTarjeta(cli.modelo_tarjeta),
      };
    }
  }

  return {
    ok: true,
    pedido: {
      codigoCorto: pedidoRow.codigo_corto,
      estado: pedidoRow.estado as "pendiente" | "cobrado" | "vencido",
      cliente,
      cantidades,
      totalCalculado,
      resumenItems: resumenPartes.join(", "),
    },
  };
}

export async function marcarPedidoCompartidoCobrado(
  codigoCorto: string
): Promise<{ ok: boolean }> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) return { ok: false };

  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("pedidos_qr")
    .update({ estado: "cobrado" })
    .eq("codigo_corto", codigoCorto.trim())
    .eq("estado", "pendiente");

  return { ok: !error };
}