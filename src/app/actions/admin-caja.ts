"use server";

import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { verificarSesionAdmin } from "@/app/actions/admin-auth";
import { decodificarPedidoQr } from "@/lib/pedido-qr";
import {
  DNI_REGEX,
  normalizarDni,
  type ClienteResumen,
} from "@/lib/fidelidad-utils";

export interface ProductoCaja {
  id: string;
  nombre: string;
  precio: number;
  categoria: string | null;
}

export interface PedidoQrResuelto {
  cliente: ClienteResumen | null;
  cantidades: Record<string, number>;
  totalCalculado: number;
  resumenItems: string;
  itemsFaltantes: number;
}

const CAMPOS_CLIENTE_CAJA =
  "id, codigo_socio, qr_token, dni, nombre, apellido, email, puntos_actuales";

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

export async function buscarClienteAdminCaja(
  consulta: string
): Promise<{ ok: boolean; cliente?: ClienteResumen; error?: string }> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) {
    return { ok: false, error: "Sesión de caja no autorizada." };
  }

  const limpia = consulta.trim();
  if (!limpia) {
    return { ok: false, error: "Ingresá un DNI, código de socio o token." };
  }

  const supabase = getSupabaseAdmin();

  if (limpia.toLowerCase().startsWith("lm_")) {
    const { data: porToken } = await supabase
      .from("clientes")
      .select(CAMPOS_CLIENTE_CAJA)
      .eq("qr_token", limpia)
      .maybeSingle();

    if (porToken) return { ok: true, cliente: porToken };
  }

  const soloNumeros = normalizarDni(limpia);
  if (!soloNumeros) {
    return { ok: false, error: "No se encontró el socio." };
  }

  if (DNI_REGEX.test(soloNumeros)) {
    const { data: porDni } = await supabase
      .from("clientes")
      .select(CAMPOS_CLIENTE_CAJA)
      .eq("dni", soloNumeros)
      .maybeSingle();

    if (porDni) return { ok: true, cliente: porDni };
  }

  const codigoNum = Number(soloNumeros);
  if (Number.isSafeInteger(codigoNum)) {
    const { data: porCodigo } = await supabase
      .from("clientes")
      .select(CAMPOS_CLIENTE_CAJA)
      .eq("codigo_socio", codigoNum)
      .maybeSingle();

    if (porCodigo) return { ok: true, cliente: porCodigo };
  }

  return { ok: false, error: "No se encontró ningún cliente con ese dato." };
}

export async function resolverPedidoQrCaja(
  rawQr: string
): Promise<{ ok: boolean; pedido?: PedidoQrResuelto; error?: string }> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) {
    return { ok: false, error: "Sesión de caja no autorizada." };
  }

  const payload = decodificarPedidoQr(rawQr);
  if (!payload) {
    return { ok: false, error: "El QR escaneado no es un pedido válido." };
  }

  const supabase = getSupabaseAdmin();

  let cliente: ClienteResumen | null = null;
  if (payload.codigoSocio) {
    const codigoNum = Number(payload.codigoSocio);
    if (Number.isSafeInteger(codigoNum)) {
      const { data: socio } = await supabase
        .from("clientes")
        .select(CAMPOS_CLIENTE_CAJA)
        .eq("codigo_socio", codigoNum)
        .maybeSingle();
      if (socio) cliente = socio;
    }
  }

  const ids = payload.items.map((i) => i.productoId);
  const { data: productosDb, error: prodError } = await supabase
    .from("productos")
    .select("id, nombre, precio")
    .in("id", ids);

  if (prodError) {
    return {
      ok: false,
      error: "No se pudieron verificar los productos del QR.",
    };
  }

  const mapaPrecios = new Map(
    (productosDb ?? []).map((p) => [
      p.id,
      { nombre: p.nombre, precio: Number(p.precio) },
    ])
  );

  const cantidades: Record<string, number> = {};
  const partesResumen: string[] = [];
  let totalCalculado = 0;
  let itemsFaltantes = 0;

  for (const item of payload.items) {
    const prod = mapaPrecios.get(item.productoId);
    if (!prod) {
      itemsFaltantes += 1;
      continue;
    }
    cantidades[item.productoId] =
      (cantidades[item.productoId] || 0) + item.cantidad;
    totalCalculado += prod.precio * item.cantidad;
    partesResumen.push(`${item.cantidad}x ${prod.nombre}`);
  }

  if (Object.keys(cantidades).length === 0) {
    return {
      ok: false,
      error: "Ningún producto del QR coincide con el catálogo actual.",
    };
  }

  return {
    ok: true,
    pedido: {
      cliente,
      cantidades,
      totalCalculado,
      resumenItems: partesResumen.join(", "),
      itemsFaltantes,
    },
  };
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