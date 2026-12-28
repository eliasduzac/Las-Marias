"use server";

import crypto from "crypto";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { verificarSesionAdmin } from "@/app/actions/admin-auth";
import {
  DNI_REGEX,
  PIN_REGEX,
  modeloTarjetaAleatorio,
  normalizarDni,
  normalizarModeloTarjeta,
  normalizarPin,
  type ClienteResumen,
  type ModeloTarjetaId,
} from "@/lib/fidelidad-utils";

const PIN_INICIAL_ADMIN = "1111";

function hashearPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(pin, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verificarPin(pin: string, almacenado: string | null): boolean {
  if (!almacenado) return false;
  const partes = almacenado.split(":");
  if (partes.length !== 2) return false;
  const [salt, hashHex] = partes;
  const candidato = crypto.scryptSync(pin, salt, 64);
  const esperado = Buffer.from(hashHex, "hex");
  if (candidato.length !== esperado.length) return false;
  return crypto.timingSafeEqual(candidato, esperado);
}

const CAMPOS_CLIENTE =
  "id, codigo_socio, qr_token, dni, nombre, apellido, email, puntos_actuales, puntos_historico, modelo_tarjeta, pin_hash";

function mapearCliente(row: {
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
  pin_hash?: string | null;
}): ClienteResumen {
  const usaPinInicial = verificarPin(PIN_INICIAL_ADMIN, row.pin_hash ?? null);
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
    tiene_pin: Boolean(row.pin_hash),
    requiere_cambio_pin: usaPinInicial || !row.email,
  };
}

export async function registrarOBuscarCliente(input: {
  dni: string;
  nombre?: string;
  apellido?: string;
  email?: string;
  pin?: string;
}): Promise<{
  ok: boolean;
  yaExiste?: boolean;
  recomendarActualizar?: boolean;
  cliente?: ClienteResumen;
  error?: string;
}> {
  const dni = normalizarDni(input.dni);
  if (!DNI_REGEX.test(dni)) {
    return {
      ok: false,
      error: "El DNI debe tener entre 7 y 8 números, sin puntos.",
    };
  }

  const nombre = (input.nombre ?? "").trim();
  const apellido = (input.apellido ?? "").trim();

  const pin = normalizarPin(input.pin || "");
  if (!PIN_REGEX.test(pin)) {
    return {
      ok: false,
      error: "Elegí un PIN numérico de 4 dígitos para proteger tu cuenta.",
    };
  }

  const email = input.email?.trim().toLowerCase() || null;
  const supabase = getSupabaseAdmin();

  const { data: existente } = await supabase
    .from("clientes")
    .select(CAMPOS_CLIENTE)
    .eq("dni", dni)
    .maybeSingle();

  if (existente) {
    const mapeado = mapearCliente(existente);
    return {
      ok: false,
      yaExiste: true,
      recomendarActualizar: mapeado.requiere_cambio_pin,
      cliente: mapeado,
      error:
        "Ese DNI ya está cargado como socio en Club Las María's. Te recomendamos cargar tu correo electrónico y cambiar tu PIN inicial (1111).",
    };
  }

  const qrToken = `lm_${crypto.randomBytes(16).toString("hex")}`;
  const pinHash = hashearPin(pin);
  const modeloInicial = modeloTarjetaAleatorio();

  const { data, error } = await supabase
    .from("clientes")
    .insert({
      dni,
      nombre,
      apellido,
      email,
      qr_token: qrToken,
      pin_hash: pinHash,
      modelo_tarjeta: modeloInicial,
      puntos_historico: 0,
    })
    .select(CAMPOS_CLIENTE)
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: "No se pudo crear el socio. Revisá los datos.",
    };
  }

  return { ok: true, cliente: mapearCliente(data) };
}

export async function crearSocioDesdeAdmin(input: {
  dni: string;
  nombre?: string;
  apellido?: string;
  email?: string;
}): Promise<{ ok: boolean; cliente?: ClienteResumen; error?: string }> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) {
    return { ok: false, error: "Sesión de caja no autorizada." };
  }

  const dni = normalizarDni(input.dni);
  if (!DNI_REGEX.test(dni)) {
    return {
      ok: false,
      error: "El DNI debe tener entre 7 y 8 números, sin puntos.",
    };
  }

  const nombre = (input.nombre ?? "").trim();
  const apellido = (input.apellido ?? "").trim();
  const email = input.email?.trim().toLowerCase() || null;

  const supabase = getSupabaseAdmin();

  const { data: existente } = await supabase
    .from("clientes")
    .select(CAMPOS_CLIENTE)
    .eq("dni", dni)
    .maybeSingle();

  if (existente) {
    return { ok: true, cliente: mapearCliente(existente) };
  }

  const qrToken = `lm_${crypto.randomBytes(16).toString("hex")}`;
  const pinHash = hashearPin(PIN_INICIAL_ADMIN);
  const modeloInicial = modeloTarjetaAleatorio();

  const { data, error } = await supabase
    .from("clientes")
    .insert({
      dni,
      nombre,
      apellido,
      email,
      qr_token: qrToken,
      pin_hash: pinHash,
      modelo_tarjeta: modeloInicial,
      puntos_historico: 0,
    })
    .select(CAMPOS_CLIENTE)
    .single();

  if (error || !data) {
    return { ok: false, error: "No se pudo crear el socio desde caja." };
  }

  return { ok: true, cliente: mapearCliente(data) };
}

export async function actualizarEmailYPinSocio(input: {
  dni: string;
  pinActual: string;
  nuevoPin: string;
  email: string;
}): Promise<{ ok: boolean; cliente?: ClienteResumen; error?: string }> {
  const dni = normalizarDni(input.dni);
  const pinActual = normalizarPin(input.pinActual);
  const nuevoPin = normalizarPin(input.nuevoPin);
  const email = input.email.trim().toLowerCase();

  if (!DNI_REGEX.test(dni)) {
    return { ok: false, error: "DNI inválido." };
  }
  if (!PIN_REGEX.test(pinActual) || !PIN_REGEX.test(nuevoPin)) {
    return {
      ok: false,
      error: "El PIN actual y el nuevo PIN deben ser numéricos de 4 dígitos.",
    };
  }
  if (!email || !email.includes("@")) {
    return { ok: false, error: "Ingresá un correo electrónico válido." };
  }

  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("clientes")
    .select(CAMPOS_CLIENTE)
    .eq("dni", dni)
    .maybeSingle();

  if (!data) {
    return { ok: false, error: "No se encontró el socio." };
  }

  if (data.pin_hash && !verificarPin(pinActual, data.pin_hash)) {
    return { ok: false, error: "El PIN actual es incorrecto." };
  }

  const nuevoHash = hashearPin(nuevoPin);
  const { data: actualizado, error } = await supabase
    .from("clientes")
    .update({ email, pin_hash: nuevoHash })
    .eq("id", data.id)
    .select(CAMPOS_CLIENTE)
    .single();

  if (error || !actualizado) {
    return { ok: false, error: "No se pudieron guardar los cambios." };
  }

  return { ok: true, cliente: mapearCliente(actualizado) };
}

export async function iniciarSesionSocio(input: {
  dni: string;
  pin: string;
}): Promise<{ ok: boolean; cliente?: ClienteResumen; error?: string }> {
  const dni = normalizarDni(input.dni);
  const pin = normalizarPin(input.pin);

  if (!DNI_REGEX.test(dni) || !PIN_REGEX.test(pin)) {
    return { ok: false, error: "Ingresá DNI válido y PIN de 4 dígitos." };
  }

  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("clientes")
    .select(CAMPOS_CLIENTE)
    .eq("dni", dni)
    .maybeSingle();

  if (!data) {
    return { ok: false, error: "DNI o PIN incorrecto." };
  }

  if (!data.pin_hash) {
    const nuevoHash = hashearPin(pin);
    await supabase
      .from("clientes")
      .update({ pin_hash: nuevoHash })
      .eq("id", data.id);
    return {
      ok: true,
      cliente: mapearCliente({ ...data, pin_hash: nuevoHash }),
    };
  }

  if (!verificarPin(pin, data.pin_hash)) {
    return { ok: false, error: "DNI o PIN incorrecto." };
  }

  return { ok: true, cliente: mapearCliente(data) };
}

export async function buscarClientePorQrToken(
  tokenOrPayload: string
): Promise<{ ok: boolean; cliente?: ClienteResumen; error?: string }> {
  const limpio = tokenOrPayload.replace(/^LASMARIAS:/i, "").trim();
  if (!limpio) {
    return { ok: false, error: "Token de socio inválido." };
  }

  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("clientes")
    .select(CAMPOS_CLIENTE)
    .eq("qr_token", limpio)
    .maybeSingle();

  if (!data) {
    return { ok: false, error: "No se encontró el socio." };
  }

  return { ok: true, cliente: mapearCliente(data) };
}

export async function actualizarModeloTarjetaSocio(input: {
  qrToken: string;
  modelo?: ModeloTarjetaId;
}): Promise<{ ok: boolean; cliente?: ClienteResumen; error?: string }> {
  const limpio = input.qrToken.replace(/^LASMARIAS:/i, "").trim();
  if (!limpio) {
    return { ok: false, error: "Sesión de socio inválida." };
  }

  const supabase = getSupabaseAdmin();
  const { data: actual } = await supabase
    .from("clientes")
    .select(CAMPOS_CLIENTE)
    .eq("qr_token", limpio)
    .maybeSingle();

  if (!actual) {
    return { ok: false, error: "No se encontró el socio." };
  }

  const modeloActual = normalizarModeloTarjeta(actual.modelo_tarjeta);
  const siguienteModelo: ModeloTarjetaId =
    input.modelo && input.modelo !== modeloActual
      ? normalizarModeloTarjeta(input.modelo)
      : (((modeloActual % 5) + 1) as ModeloTarjetaId);

  const { data: actualizado, error } = await supabase
    .from("clientes")
    .update({ modelo_tarjeta: siguienteModelo })
    .eq("id", actual.id)
    .select(CAMPOS_CLIENTE)
    .single();

  if (error || !actualizado) {
    return { ok: false, error: "No se pudo cambiar el diseño de la tarjeta." };
  }

  return { ok: true, cliente: mapearCliente(actualizado) };
}