"use server";

import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { verificarSesionAdmin } from "@/app/actions/admin-auth";

export interface ProductoVendidoItem {
  nombre: string;
  cantidad: number;
}

export interface CeldaHorarioDia {
  diaIndex: number; // 0 = Lun ... 6 = Dom
  hora: number; // 0..23
  cantidad: number;
  montoArs: number;
}

export interface EstadisticasCajaData {
  desde: string;
  hasta: string;
  totalCompras: number;
  totalMontoArs: number;
  productos: ProductoVendidoItem[];
  matrizHorarios: CeldaHorarioDia[];
  horasActivas: number[];
}

function parsearCantidadesDesdeNota(nota: string | null): ProductoVendidoItem[] {
  if (!nota) return [];
  const parteItems = nota.split(" - ")[0] ?? nota;
  const segmentos = parteItems.split(",");
  const resultados: ProductoVendidoItem[] = [];

  for (const seg of segmentos) {
    const match = seg.trim().match(/^(\d+)\s*[x×]\s*(.+)$/i);
    if (!match) continue;
    const cantidad = parseInt(match[1], 10);
    const nombre = match[2].trim();
    if (cantidad > 0 && nombre) {
      resultados.push({ nombre, cantidad });
    }
  }
  return resultados;
}

export async function obtenerEstadisticasCaja(params?: {
  desde?: string; // YYYY-MM-DD
  hasta?: string; // YYYY-MM-DD
}): Promise<{ ok: boolean; data?: EstadisticasCajaData; error?: string }> {
  const autorizado = await verificarSesionAdmin();
  if (!autorizado) {
    return { ok: false, error: "Sesión de caja no autorizada." };
  }

  const hoy = new Date();
  const hace7Dias = new Date();
  hace7Dias.setDate(hoy.getDate() - 6);

  const toYmd = (d: Date) => d.toISOString().slice(0, 10);
  const desdeStr = params?.desde && /^\d{4}-\d{2}-\d{2}$/.test(params.desde)
    ? params.desde
    : toYmd(hace7Dias);
  const hastaStr = params?.hasta && /^\d{4}-\d{2}-\d{2}$/.test(params.hasta)
    ? params.hasta
    : toYmd(hoy);

  const inicioIso = `${desdeStr}T00:00:00.000Z`;
  const finIso = `${hastaStr}T23:59:59.999Z`;

  const supabase = getSupabaseAdmin();
  const { data: filas, error } = await supabase
    .from("movimientos_puntos")
    .select("tipo, monto_ars, nota, creado_en")
    .eq("tipo", "compra")
    .gte("creado_en", inicioIso)
    .lte("creado_en", finIso)
    .order("creado_en", { ascending: true });

  if (error) {
    return { ok: false, error: "No se pudieron cargar las estadísticas." };
  }

  const mapaProductos = new Map<string, number>();
  const mapaMatriz = new Map<string, CeldaHorarioDia>();
  const horasSet = new Set<number>();

  let totalCompras = 0;
  let totalMontoArs = 0;

  for (const row of filas ?? []) {
    totalCompras += 1;
    const monto = Number(row.monto_ars) || 0;
    totalMontoArs += monto;

    for (const item of parsearCantidadesDesdeNota(row.nota)) {
      mapaProductos.set(
        item.nombre,
        (mapaProductos.get(item.nombre) || 0) + item.cantidad
      );
    }

    const fecha = new Date(row.creado_en);
    // Convertir domingo (0) -> 6, lunes (1) -> 0
    const diaIndex = (fecha.getDay() + 6) % 7;
    const hora = fecha.getHours();
    horasSet.add(hora);

    const key = `${diaIndex}-${hora}`;
    const prev = mapaMatriz.get(key) || {
      diaIndex,
      hora,
      cantidad: 0,
      montoArs: 0,
    };
    prev.cantidad += 1;
    prev.montoArs += monto;
    mapaMatriz.set(key, prev);
  }

  const productos = Array.from(mapaProductos.entries())
    .map(([nombre, cantidad]) => ({ nombre, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad);

  const horasActivas =
    horasSet.size > 0
      ? Array.from(horasSet).sort((a, b) => a - b)
      : [9, 10, 11, 12, 16, 17, 18, 19, 20];

  return {
    ok: true,
    data: {
      desde: desdeStr,
      hasta: hastaStr,
      totalCompras,
      totalMontoArs,
      productos,
      matrizHorarios: Array.from(mapaMatriz.values()),
      horasActivas,
    },
  };
}