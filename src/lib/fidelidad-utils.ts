export const DNI_REGEX = /^[0-9]{7,8}$/;

export function normalizarDni(valor: string): string {
  return valor.replace(/\D/g, "");
}

export interface ClienteResumen {
  id: string;
  codigo_socio: number;
  dni: string;
  nombre: string;
  apellido: string;
  email: string | null;
  puntos_actuales: number;
}