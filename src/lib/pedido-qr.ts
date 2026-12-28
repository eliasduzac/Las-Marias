export interface ItemPedidoQr {
  productoId: string;
  cantidad: number;
}

export interface PedidoQrPayload {
  codigoSocio: string | null;
  items: ItemPedidoQr[];
  timestamp: number;
}

export function codificarPedidoQr(input: {
  codigoSocio: string | null;
  cantidades: Record<string, number>;
}): string {
  const itemsStr = Object.entries(input.cantidades)
    .filter(([, cant]) => Number.isInteger(cant) && cant > 0)
    .map(([id, cant]) => `${id}:${cant}`)
    .join(",");

  const socioPart = input.codigoSocio ? input.codigoSocio.replace(/\D/g, "") : "0";
  const ts = Date.now();
  return `LMORD|${socioPart}|${itemsStr}|${ts}`;
}

export function decodificarPedidoQr(raw: string): PedidoQrPayload | null {
  const texto = raw.trim();
  if (!texto.toUpperCase().startsWith("LMORD|")) return null;

  const partes = texto.split("|");
  if (partes.length < 3) return null;

  const socioRaw = (partes[1] || "").replace(/\D/g, "");
  const codigoSocio = socioRaw && socioRaw !== "0" ? socioRaw : null;

  const items: ItemPedidoQr[] = (partes[2] || "")
    .split(",")
    .map((par) => par.trim())
    .filter(Boolean)
    .map((par) => {
      const [productoId, cantStr] = par.split(":");
      const cantidad = Number.parseInt(cantStr || "0", 10);
      return {
        productoId: (productoId || "").trim(),
        cantidad: Number.isFinite(cantidad) ? cantidad : 0,
      };
    })
    .filter((item) => item.productoId.length > 0 && item.cantidad > 0);

  if (items.length === 0) return null;

  const timestamp = Number.parseInt(partes[3] || "0", 10) || 0;
  return { codigoSocio, items, timestamp };
}