"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { verificarSesionAdmin } from "@/app/actions/admin-auth";

export interface ProductoAdmin {
  id: string;
  nombre: string;
  descripcion: string | null;
  precio: number;
  categoria: string | null;
  disponible: boolean;
}

export async function listarProductosAdmin(): Promise<{
  ok: boolean;
  productos?: ProductoAdmin[];
  error?: string;
}> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) {
    return { ok: false, error: "Sesión de caja no autorizada." };
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("productos")
    .select("id, nombre, descripcion, precio, categoria, disponible")
    .order("categoria", { ascending: true })
    .order("nombre", { ascending: true });

  if (error) {
    return { ok: false, error: "No se pudieron cargar los productos." };
  }

  return { ok: true, productos: data ?? [] };
}

export async function crearProductoAdmin(input: {
  nombre: string;
  descripcion?: string;
  precio: number;
  categoria?: string;
  disponible?: boolean;
}): Promise<{ ok: boolean; producto?: ProductoAdmin; error?: string }> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) {
    return { ok: false, error: "Sesión de caja no autorizada." };
  }

  const nombre = input.nombre.trim();
  const precio = Number(input.precio);
  if (!nombre) {
    return { ok: false, error: "Ingresá el nombre del producto." };
  }
  if (!Number.isFinite(precio) || precio <= 0) {
    return { ok: false, error: "El precio debe ser mayor a 0." };
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("productos")
    .insert({
      nombre,
      descripcion: input.descripcion?.trim() || null,
      precio,
      categoria: input.categoria?.trim() || null,
      disponible: input.disponible ?? true,
    })
    .select("id, nombre, descripcion, precio, categoria, disponible")
    .single();

  if (error || !data) {
    return { ok: false, error: "No se pudo crear el producto." };
  }

  revalidatePath("/menu");
  revalidatePath("/admin");
  return { ok: true, producto: data };
}

export async function actualizarProductoAdmin(input: {
  id: string;
  nombre: string;
  descripcion?: string;
  precio: number;
  categoria?: string;
  disponible: boolean;
}): Promise<{ ok: boolean; producto?: ProductoAdmin; error?: string }> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) {
    return { ok: false, error: "Sesión de caja no autorizada." };
  }

  const nombre = input.nombre.trim();
  const precio = Number(input.precio);
  if (!input.id || !nombre) {
    return { ok: false, error: "Datos del producto incompletos." };
  }
  if (!Number.isFinite(precio) || precio <= 0) {
    return { ok: false, error: "El precio debe ser mayor a 0." };
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("productos")
    .update({
      nombre,
      descripcion: input.descripcion?.trim() || null,
      precio,
      categoria: input.categoria?.trim() || null,
      disponible: input.disponible,
    })
    .eq("id", input.id)
    .select("id, nombre, descripcion, precio, categoria, disponible")
    .single();

  if (error || !data) {
    return { ok: false, error: "No se pudo actualizar el producto." };
  }

  revalidatePath("/menu");
  revalidatePath("/admin");
  return { ok: true, producto: data };
}

export async function eliminarProductoAdmin(
  id: string
): Promise<{ ok: boolean; error?: string }> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) {
    return { ok: false, error: "Sesión de caja no autorizada." };
  }

  if (!id) {
    return { ok: false, error: "ID de producto inválido." };
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("productos").delete().eq("id", id);

  if (error) {
    return {
      ok: false,
      error:
        "No se pudo eliminar el producto. Si tiene historial, podés marcarlo como No disponible.",
    };
  }

  revalidatePath("/menu");
  revalidatePath("/admin");
  return { ok: true };
}