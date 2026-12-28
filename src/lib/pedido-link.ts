export function construirPayloadPedido(params: {
  cantidades: Record<string, number>;
  qrToken?: string | null;
}): string {
  const items = Object.entries(params.cantidades)
    .filter(([, cant]) => Number(cant) > 0)
    .map(([id, cant]) => `${id}:${Math.floor(Number(cant))}`)
    .join(",");

  const token = (params.qrToken ?? "").trim();
  return token ? `LMORD|${token}|${items}` : `LMORD|${items}`;
}

export function construirLinkPedidoAdmin(params: {
  cantidades: Record<string, number>;
  qrToken?: string | null;
  origin?: string;
}): string {
  const payload = construirPayloadPedido(params);
  const base =
    params.origin ||
    (typeof window !== "undefined" ? window.location.origin : "");
  const query = new URLSearchParams({ pedido: payload });
  return `${base}/admin?${query.toString()}`;
}