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

export interface ModeloTarjetaInfo {
  id: ModeloTarjetaId;
  nombre: string;
  imagen: string;
  alimento: string;
}

export const MODELOS_TARJETA: Record<ModeloTarjetaId, ModeloTarjetaInfo> = {
  1: {
    id: 1,
    nombre: "Chipá & Mate",
    imagen: "/images/tarjeta-modelo-1.png",
    alimento: "Chipá",
  },
  2: {
    id: 2,
    nombre: "Alfajor & Mate",
    imagen: "/images/tarjeta-modelo-2.png",
    alimento: "Alfajor",
  },
  3: {
    id: 3,
    nombre: "Pepas & Mate",
    imagen: "/images/tarjeta-modelo-3.png",
    alimento: "Pepas",
  },
  4: {
    id: 4,
    nombre: "Budín & Mate",
    imagen: "/images/tarjeta-modelo-4.png",
    alimento: "Budín",
  },
  5: {
    id: 5,
    nombre: "Empanada & Mate",
    imagen: "/images/tarjeta-modelo-5.png",
    alimento: "Empanada",
  },
};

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
  modelo_tarjeta: ModeloTarjetaId;
  tiene_pin?: boolean;
  requiere_cambio_pin?: boolean;
}