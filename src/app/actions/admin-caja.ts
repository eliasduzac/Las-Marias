"use server";

import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { verificarSesionAdmin } from "@/app/actions/admin-auth";
import {
  normalizarDni,
  normalizarModeloTarjeta,
  type ClienteResumen,
} from "@/lib/fidelidad-utils";

const CAMPOS_CLIENTE_CAJA =
  "id, codigo_socio, qr_token, dni, nombre, apellido, email, puntos_actuales, puntos_historico, modelo_tarjeta";

function mapearClienteCaja(row: {
  id: string;
  codigo_socio: number;
  qr_token: string;
  dni: string;
  nombre: string | null;
  apellido: string | null;
  email: string | null;
  puntos_actuales: number;
  puntos_historico?: number | null;
  modelo_tarjeta?: number | null;
}): ClienteResumen {
  const puntosActuales = Math.max(0, Number(row.puntos_actuales) || 0);
  const puntosHistorico = Math.max(
    puntosActuales,
    Number(row.puntos_historico ?? puntosActuales) || 0
  );

  return {
    id: row.id,
    codigo_socio: row.codigo_socio,
    qr_token: row.qr_token,
    dni: row.dni,
    nombre: row.nombre ?? "",
    apellido: row.apellido ?? "",
    email: row.email,
    puntos_actuales: puntosActuales,
    puntos_historico: puntosHistorico,
    modelo_tarjeta: normalizarModeloTarjeta(row.modelo_tarjeta),
  };
}

export async function buscarClienteAdminCaja(
  busqueda: string
): Promise<{ ok: boolean; cliente?: ClienteResumen; error?: string }> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) {
    return { ok: false, error: "Sesión de caja no autorizada." };
  }

  const limpio = busqueda.trim();
  if (!limpio) {
    return { ok: false, error: "Ingresá DNI o número de socio." };
  }

  const supabase = getSupabaseAdmin();
  const dni = normalizarDni(limpio);

  const query = dni
    ? supabase
        .from("clientes")
        .select(CAMPOS_CLIENTE_CAJA)
        .eq("dni", dni)
        .maybeSingle()
    : supabase
        .from("clientes")
        .select(CAMPOS_CLIENTE_CAJA)
        .eq("codigo_socio", Number(limpio))
        .maybeSingle();

  const { data, error } = await query;
  if (error || !data) {
    return { ok: false, error: "No se encontró el socio." };
  }

  return { ok: true, cliente: mapearClienteCaja(data) };
}

export async function resolverPedidoQrCaja(payload: string): Promise<{
  ok: boolean;
  pedido?: {
    cliente: ClienteResumen | null;
    cantidades: Record<string, number>;
    totalCalculado: number;
    resumenItems: string;
  };
  error?: string;
}> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) {
    return { ok: false, error: "Sesión de caja no autorizada." };
  }

  const partes = payload.trim().split("|");
  if (partes.length < 2 || partes[0].toUpperCase() !== "LMORD") {
    return { ok: false, error: "QR de pedido inválido." };
  }

  const tokenSocio = partes.length >= 3 ? partes[1].trim() : "";
  const rawItems = partes.length >= 3 ? partes[2] : partes[1];

  const cantidades: Record<string, number> = {};
  for (const par of rawItems.split(",")) {
    const [id, cantStr] = par.split(":");
    const cant = Math.max(0, parseInt(cantStr || "0", 10) || 0);
    if (id && cant > 0) {
      cantidades[id.trim()] = (cantidades[id.trim()] || 0) + cant;
    }
  }

  const ids = Object.keys(cantidades);
  if (ids.length === 0) {
    return { ok: false, error: "El QR de pedido no tiene productos." };
  }

  const supabase = getSupabaseAdmin();

  const { data: productosDb } = await supabase
    .from("productos")
    .select("id, nombre, precio")
    .in("id", ids);

  let totalCalculado = 0;
  const resumenPartes: string[] = [];

  for (const prod of productosDb ?? []) {
    const cant = cantidades[prod.id] || 0;
    if (cant > 0) {
      totalCalculado += Number(prod.precio) * cant;
      resumenPartes.push(`${cant}x ${prod.nombre}`);
    }
  }

  let cliente: ClienteResumen | null = null;
  if (tokenSocio) {
    const { data: cli } = await supabase
      .from("clientes")
      .select(CAMPOS_CLIENTE_CAJA)
      .eq("qr_token", tokenSocio)
      .maybeSingle();
    if (cli) {
      cliente = mapearClienteCaja(cli);
    }
  }

  return {
    ok: true,
    pedido: {
      cliente,
      cantidades,
      totalCalculado,
      resumenItems: resumenPartes.join(", "),
    },
  };
}

export async function registrarMovimientoCaja(input: {
  clienteId: string;
  tipo: "compra" | "canje";
  montoArs: number;
  puntos: number;
  medioPago: string;
  nota?: string;
}): Promise<{
  ok: boolean;
  nuevoSaldo?: number;
  nuevoHistorico?: number;
  error?: string;
}> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) {
    return { ok: false, error: "Sesión de caja no autorizada." };
  }

  const supabase = getSupabaseAdmin();

  const { data: cli, error: errCli } = await supabase
    .from("clientes")
    .select("id, puntos_actuales, puntos_historico")
    .eq("id", input.clienteId)
    .single();

  if (errCli || !cli) {
    return { ok: false, error: "Socio no encontrado." };
  }

  const saldoActual = Math.max(0, Number(cli.puntos_actuales) || 0);
  const historicoActual = Math.max(
    saldoActual,
    Number(cli.puntos_historico ?? saldoActual) || 0
  );

  if (input.tipo === "canje" && saldoActual < 100) {
    return { ok: false, error: "El socio no tiene suficientes puntos." };
  }

  const nuevoSaldo = Math.max(0, saldoActual + input.puntos);
  const incrementoHistorico =
    input.tipo === "compra" && input.puntos > 0 ? input.puntos : 0;
  const nuevoHistorico = historicoActual + incrementoHistorico;

  const { error: errMov } = await supabase.from("movimientos_puntos").insert({
    cliente_id: cli.id,
    tipo: input.tipo,
    monto_ars: input.montoArs,
    puntos: input.puntos,
    medio_pago: input.medioPago,
    nota: input.nota || null,
  });

  if (errMov) {
    return { ok: false, error: "No se pudo registrar el movimiento." };
  }

  const { error: errUpd } = await supabase
    .from("clientes")
    .update({
      puntos_actuales: nuevoSaldo,
      puntos_historico: nuevoHistorico,
    })
    .eq("id", cli.id);

  if (errUpd) {
    return { ok: false, error: "No se pudo actualizar el saldo." };
  }

  return { ok: true, nuevoSaldo, nuevoHistorico };
}