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

function normalizarTextoLax(valor: string | null | undefined): string {
  return (valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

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

export async function buscarClientesAdminCaja(busqueda: string): Promise<{
  ok: boolean;
  clientes?: ClienteResumen[];
  error?: string;
}> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) {
    return { ok: false, error: "Sesión de caja no autorizada." };
  }

  const limpio = busqueda.trim();
  if (!limpio) {
    return { ok: true, clientes: [] };
  }

  const supabase = getSupabaseAdmin();
  const soloDigitos = limpio.replace(/^#/, "").replace(/\D/g, "");
  const esSoloNumero = /^\s*#?\d+\s*$/.test(limpio) && soloDigitos.length > 0;

  if (esSoloNumero) {
    const dniNorm = normalizarDni(soloDigitos);
    const codNum = Number(soloDigitos);

    const { data: porDni } = await supabase
      .from("clientes")
      .select(CAMPOS_CLIENTE_CAJA)
      .ilike("dni", `${dniNorm}%`)
      .limit(12);

    const { data: porCodigo } =
      Number.isSafeInteger(codNum) && codNum > 0
        ? await supabase
            .from("clientes")
            .select(CAMPOS_CLIENTE_CAJA)
            .eq("codigo_socio", codNum)
            .limit(12)
        : { data: [] };

    const mapa = new Map<string, ClienteResumen>();
    for (const row of [...(porDni ?? []), ...(porCodigo ?? [])]) {
      mapa.set(row.id, mapearClienteCaja(row));
    }

    const resultados = Array.from(mapa.values());
    if (resultados.length === 0) {
      return { ok: false, error: "No se encontró el socio." };
    }
    return { ok: true, clientes: resultados };
  }

  const tokens = normalizarTextoLax(limpio).split(" ").filter(Boolean);
  if (tokens.length === 0) {
    return { ok: true, clientes: [] };
  }

  // Traemos un lote acotado y filtramos sin tildes para que "Elias" encuentre "Elías"
  const { data, error } = await supabase
    .from("clientes")
    .select(CAMPOS_CLIENTE_CAJA)
    .order("codigo_socio", { ascending: true })
    .limit(300);

  if (error || !data) {
    return { ok: false, error: "No se pudo consultar socios." };
  }

  const filtrados = data
    .map(mapearClienteCaja)
    .filter((cli) => {
      const nombreCompleto = normalizarTextoLax(
        `${cli.nombre} ${cli.apellido} ${cli.dni} ${cli.codigo_socio}`
      );
      return tokens.every((tok) => nombreCompleto.includes(tok));
    })
    .slice(0, 15);

  if (filtrados.length === 0) {
    return { ok: false, error: "No se encontró ningún socio con ese nombre." };
  }

  return { ok: true, clientes: filtrados };
}

export async function buscarClienteAdminCaja(
  busqueda: string
): Promise<{ ok: boolean; cliente?: ClienteResumen; error?: string }> {
  const res = await buscarClientesAdminCaja(busqueda);
  if (!res.ok || !res.clientes || res.clientes.length === 0) {
    return { ok: false, error: res.error || "No se encontró el socio." };
  }
  return { ok: true, cliente: res.clientes[0] };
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
    if (cli) cliente = mapearClienteCaja(cli);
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
  idempotencyKey?: string;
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
  const { data, error } = await supabase.rpc(
    "registrar_movimiento_caja_atomico",
    {
      p_cliente_id: input.clienteId,
      p_tipo: input.tipo,
      p_monto_ars: input.montoArs,
      p_puntos: input.puntos,
      p_medio_pago: input.medioPago,
      p_nota: input.nota || null,
      p_idempotency_key: input.idempotencyKey || null,
    }
  );

  if (error) {
    if (error.message?.includes("PUNTOS_INSUFICIENTES")) {
      return { ok: false, error: "El socio no tiene suficientes puntos." };
    }
    if (error.message?.includes("SOCIO_NO_ENCONTRADO")) {
      return { ok: false, error: "Socio no encontrado." };
    }
    return {
      ok: false,
      error: `No se pudo registrar el movimiento (${error.message}).`,
    };
  }

  const row = Array.isArray(data) ? data[0] : data;
  return {
    ok: true,
    nuevoSaldo: Number(row?.nuevo_saldo ?? 0),
    nuevoHistorico: Number(row?.nuevo_historico ?? 0),
  };
}

export async function ajustarPuntosSocioAdmin(input: {
  clienteId: string;
  deltaPuntos: number;
  afectarHistorico: boolean;
  motivo?: string;
  idempotencyKey?: string;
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

  const delta = Math.trunc(Number(input.deltaPuntos));
  if (!Number.isFinite(delta) || delta === 0) {
    return {
      ok: false,
      error: "Ingresá una cantidad distinta de 0 (positiva o negativa).",
    };
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("ajustar_puntos_admin_atomico", {
    p_cliente_id: input.clienteId,
    p_delta_puntos: delta,
    p_afectar_historico: Boolean(input.afectarHistorico),
    p_motivo: input.motivo?.trim() || "Ajuste manual desde caja",
    p_idempotency_key: input.idempotencyKey || null,
  });

  if (error) {
    if (error.message?.includes("SOCIO_NO_ENCONTRADO")) {
      return { ok: false, error: "Socio no encontrado." };
    }
    return {
      ok: false,
      error: `No se pudo ajustar los puntos (${error.message}).`,
    };
  }

  const row = Array.isArray(data) ? data[0] : data;
  return {
    ok: true,
    nuevoSaldo: Number(row?.nuevo_saldo ?? 0),
    nuevoHistorico: Number(row?.nuevo_historico ?? 0),
  };
}

export async function obtenerResumenCajaHoy(): Promise<{
  ok: boolean;
  resumen?: {
    totalHoy: number;
    efectivoHoy: number;
    bancoProvinciaHoy: number;
    comprasCount: number;
    canjesCount: number;
  };
}> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) return { ok: false };

  const supabase = getSupabaseAdmin();
  const inicioDia = new Date();
  inicioDia.setHours(0, 0, 0, 0);

  const { data, error } = await supabase
    .from("movimientos_puntos")
    .select("tipo, monto_ars, medio_pago")
    .gte("creado_en", inicioDia.toISOString());

  if (error || !data) return { ok: false };

  let totalHoy = 0;
  let efectivoHoy = 0;
  let bancoProvinciaHoy = 0;
  let comprasCount = 0;
  let canjesCount = 0;

  for (const m of data) {
    const monto = Number(m.monto_ars) || 0;
    if (m.tipo === "canje") {
      canjesCount += 1;
    } else if (m.tipo !== "ajuste_admin") {
      comprasCount += 1;
      totalHoy += monto;
      if (m.medio_pago === "efectivo") efectivoHoy += monto;
      if (m.medio_pago === "banco_provincia") bancoProvinciaHoy += monto;
    }
  }

  return {
    ok: true,
    resumen: {
      totalHoy,
      efectivoHoy,
      bancoProvinciaHoy,
      comprasCount,
      canjesCount,
    },
  };
}