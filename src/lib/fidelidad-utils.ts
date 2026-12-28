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

export interface ClienteResumen {
  id: string;
  codigo_socio: number;
  qr_token: string;
  dni: string;
  nombre: string;
  apellido: string;
  email: string | null;
  puntos_actuales: number;
  tiene_pin?: boolean;
  requiere_cambio_pin?: boolean;
}