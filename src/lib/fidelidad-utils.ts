export const DNI_REGEX = /^[0-9]{7,8}$/;
export const PIN_REGEX = /^[0-9]{4}$/;

export function normalizarDni(valor: string): string {
  return valor.replace(/\D/g, "");
}

export function normalizarPin(valor: string): string {
  return valor.replace(/\D/g, "").slice(0, 4);
}

export function enmascararDni(dni: string): string {
  const limpio = normalizarDni(dni);
  if (limpio.length <= 4) return limpio;
  return `${limpio.slice(0, 2)}***${limpio.slice(-2)}`;
}

export type ModeloTarjetaId = 1 | 2 | 3 | 4 | 5;
export type NivelSocioId = "principiante" | "respetable" | "accionista";

export interface NivelSocioInfo {
  id: NivelSocioId;
  titulo: string;
  minPuntos: number;
  siguienteMeta: number | null;
  carpetaPrefijo: "modelo" | "respetable" | "accionista";
  badgeClass: string;
  barraClass: string;
  textoAcuñado: string;
}

export const NIVELES_SOCIO: Record<NivelSocioId, NivelSocioInfo> = {
  principiante: {
    id: "principiante",
    titulo: "Principiante",
    minPuntos: 0,
    siguienteMeta: 100,
    carpetaPrefijo: "modelo",
    badgeClass: "bg-[#f3ead6] text-[#1b3317] border-[#2f4b26]/20",
    barraClass: "bg-[#e5a93c]",
    textoAcuñado: "Edición Beige",
  },
  respetable: {
    id: "respetable",
    titulo: "Cliente Respetable",
    minPuntos: 100,
    siguienteMeta: 300,
    carpetaPrefijo: "respetable",
    badgeClass: "bg-[#e35d20]/15 text-[#b8430e] border-[#e35d20]/35",
    barraClass: "bg-[#e35d20]",
    textoAcuñado: "Edición Ámbar",
  },
  accionista: {
    id: "accionista",
    titulo: "Accionista Principal",
    minPuntos: 300,
    siguienteMeta: null,
    carpetaPrefijo: "accionista",
    badgeClass: "bg-[#3b2314] text-[#f5d08a] border-[#f5d08a]/35",
    barraClass: "bg-[#c88a2b]",
    textoAcuñado: "Edición Cacao",
  },
};

export function obtenerNivelSocio(puntosHistoricos: number): NivelSocioInfo {
  const safePuntos = Math.max(0, Number(puntosHistoricos) || 0);
  if (safePuntos >= 300) return NIVELES_SOCIO.accionista;
  if (safePuntos >= 100) return NIVELES_SOCIO.respetable;
  return NIVELES_SOCIO.principiante;
}

export interface ModeloTarjetaInfo {
  id: ModeloTarjetaId;
  nombre: string;
  alimento: string;
}

export const MODELOS_TARJETA: Record<ModeloTarjetaId, ModeloTarjetaInfo> = {
  1: { id: 1, nombre: "Chipá & Mate", alimento: "Chipá" },
  2: { id: 2, nombre: "Alfajor & Mate", alimento: "Alfajor" },
  3: { id: 3, nombre: "Pepas & Mate", alimento: "Pepas" },
  4: { id: 4, nombre: "Budín & Mate", alimento: "Budín" },
  5: { id: 5, nombre: "Empanada & Mate", alimento: "Empanada" },
};

export function obtenerImagenTarjeta(
  modelo: ModeloTarjetaId,
  puntosHistoricos: number
): string {
  const nivel = obtenerNivelSocio(puntosHistoricos);
  return `/images/tarjeta-${nivel.carpetaPrefijo}-${modelo}.png`;
}

export function normalizarModeloTarjeta(valor: unknown): ModeloTarjetaId {
  const num = Number(valor);
  if (num === 1 || num === 2 || num === 3 || num === 4 || num === 5) {
    return num;
  }
  return 1;
}

export function modeloTarjetaAleatorio(): ModeloTarjetaId {
  const ids: ModeloTarjetaId[] = [1, 2, 3, 4, 5];
  const idx = Math.floor(Math.random() * ids.length);
  return ids[idx];
}

export interface ClienteResumen {
  id: string;
  codigo_socio: number;
  qr_token: string;
  dni: string;
  nombre: string;
  apellido: string;
  email: string | null;
  puntos_actuales: number;
  puntos_historico: number;
  modelo_tarjeta: ModeloTarjetaId;
  tiene_pin?: boolean;
  requiere_cambio_pin?: boolean;
}