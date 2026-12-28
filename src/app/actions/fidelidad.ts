"use server";

import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  DNI_REGEX,
  normalizarDni,
  type ClienteResumen,
} from "@/lib/fidelidad-utils";

export async function registrarOBuscarCliente(input: {
  dni: string;
  nombre: string;
  apellido: string;
  email?: string;
}): Promise<{ ok: boolean; cliente?: ClienteResumen; error?: string }> {
  const dni = normalizarDni(input.dni);
  if (!DNI_REGEX.test(dni)) {
    return {
      ok: false,
      error: "El DNI debe tener entre 7 y 8 números, sin puntos.",
    };
  }

  const nombre = input.nombre.trim();
  const apellido = input.apellido.trim();
  if (!nombre || !apellido) {
    return { ok: false, error: "Completá nombre y apellido." };
  }

  const email = input.email?.trim().toLowerCase() || null;
  const supabase = getSupabaseAdmin();

  const { data: existente } = await supabase
    .from("clientes")
    .select("id, codigo_socio, dni, nombre, apellido, email, puntos_actuales")
    .eq("dni", dni)
    .maybeSingle();

  if (existente) {
    return { ok: true, cliente: existente };
  }

  const { data, error } = await supabase
    .from("clientes")
    .insert({ dni, nombre, apellido, email })
    .select("id, codigo_socio, dni, nombre, apellido, email, puntos_actuales")
    .single();

  if (error) {
    return {
      ok: false,
      error: "No se pudo crear el socio. Revisá los datos.",
    };
  }

  return { ok: true, cliente: data };
}

export async function buscarClientePorDniOCodigo(
  consulta: string
): Promise<{ ok: boolean; cliente?: ClienteResumen; error?: string }> {
  const limpia = consulta.trim();
  const soloNumeros = normalizarDni(limpia);

  if (!soloNumeros) {
    return { ok: false, error: "Ingresá un DNI o código de socio válido." };
  }

  const supabase = getSupabaseAdmin();

  if (DNI_REGEX.test(soloNumeros)) {
    const { data: porDni } = await supabase
      .from("clientes")
      .select("id, codigo_socio, dni, nombre, apellido, email, puntos_actuales")
      .eq("dni", soloNumeros)
      .maybeSingle();

    if (porDni) return { ok: true, cliente: porDni };
  }

  const codigoNum = Number(soloNumeros);
  if (Number.isSafeInteger(codigoNum)) {
    const { data: porCodigo } = await supabase
      .from("clientes")
      .select("id, codigo_socio, dni, nombre, apellido, email, puntos_actuales")
      .eq("codigo_socio", codigoNum)
      .maybeSingle();

    if (porCodigo) return { ok: true, cliente: porCodigo };
  }

  return {
    ok: false,
    error: "No se encontró ningún cliente con ese DNI o código.",
  };
}

export async function acreditarOCanjearPuntos(input: {
  adminPin: string;
  clienteId: string;
  tipo: "compra" | "canje" | "referido" | "ajuste";
  montoArs: number;
  puntos: number;
  nota?: string;
}): Promise<{ ok: boolean; nuevoSaldo?: number; error?: string }> {
  if (!process.env.ADMIN_PIN || input.adminPin !== process.env.ADMIN_PIN) {
    return { ok: false, error: "PIN de caja inválido." };
  }

  if (!Number.isInteger(input.puntos) || input.puntos === 0) {
    return {
      ok: false,
      error: "La cantidad de puntos debe ser un entero distinto de cero.",
    };
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("registrar_movimiento_puntos", {
    p_cliente_id: input.clienteId,
    p_tipo: input.tipo,
    p_monto_ars: input.montoArs,
    p_puntos: input.puntos,
    p_nota: input.nota?.trim() || null,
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