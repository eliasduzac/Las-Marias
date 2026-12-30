export interface MovimientoPendienteCaja {
  idempotencyKey: string;
  clienteId: string;
  nombreSocio: string;
  tipo: "compra" | "canje";
  montoArs: number;
  puntos: number;
  medioPago: string;
  nota?: string;
  codigoPedidoActivo?: string | null;
  creadoEn: string;
}

const COLA_KEY = "las_marias_cola_caja_v1";

export function leerColaCaja(): MovimientoPendienteCaja[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(COLA_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function guardarColaCaja(items: MovimientoPendienteCaja[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(COLA_KEY, JSON.stringify(items));
}

export function encolarMovimientoCaja(item: MovimientoPendienteCaja): void {
  const actual = leerColaCaja();
  if (actual.some((x) => x.idempotencyKey === item.idempotencyKey)) return;
  actual.push(item);
  guardarColaCaja(actual);
}

export function quitarDeColaCaja(idempotencyKey: string): void {
  const filtrada = leerColaCaja().filter(
    (x) => x.idempotencyKey !== idempotencyKey
  );
  guardarColaCaja(filtrada);
}

export function crearIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `lm_${crypto.randomUUID()}`;
  }
  return `lm_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}