"use client";

import React, { useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  construirLinkPedidoAdmin,
  construirPayloadPedido,
} from "@/lib/pedido-link";

interface ModalPedidoQrProps {
  abierto: boolean;
  onCerrar: () => void;
  cantidades: Record<string, number>;
  qrToken?: string | null;
  totalEstimado: number;
  resumenItems: string;
}

export default function ModalPedidoQr({
  abierto,
  onCerrar,
  cantidades,
  qrToken,
  totalEstimado,
  resumenItems,
}: ModalPedidoQrProps) {
  const [copiado, setCopiado] = useState(false);

  const payload = useMemo(
    () => construirPayloadPedido({ cantidades, qrToken }),
    [cantidades, qrToken]
  );

  const linkCaja = useMemo(
    () => construirLinkPedidoAdmin({ cantidades, qrToken }),
    [cantidades, qrToken]
  );

  if (!abierto) return null;

  const handleCopiarLink = async () => {
    try {
      await navigator.clipboard.writeText(linkCaja);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  };

  const mensajeWhatsApp = encodeURIComponent(
    `Hola! Te paso el link de mi pedido para caja (${resumenItems || "pedido"} - $${totalEstimado.toLocaleString("es-AR")}):\n${linkCaja}`
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl">
        <h2 className="text-lg font-bold text-[#1b3317]">
          QR y link para caja
        </h2>
        <p className="mt-1 text-xs text-stone-500">
          Mostrá el QR en el puesto o mandá el link directo para que lo carguen.
        </p>

        <div className="mx-auto mt-4 inline-flex rounded-2xl border border-stone-200 bg-white p-3">
          <QRCodeSVG value={payload} size={184} level="M" includeMargin={false} />
        </div>

        <p className="mt-3 text-xs font-medium text-stone-700">
          {resumenItems || "Pedido armado"}
        </p>
        <p className="text-sm font-extrabold text-[#1b3317]">
          Total estimado: ${totalEstimado.toLocaleString("es-AR")}
        </p>

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={handleCopiarLink}
            className="w-full rounded-xl border border-[#1b3317]/25 bg-[#f9f6ee] py-2.5 text-xs font-semibold text-[#1b3317] transition hover:bg-stone-200/70"
          >
            {copiado ? "¡Link copiado!" : "Copiar link para caja"}
          </button>

          <a
            href={`https://wa.me/?text=${mensajeWhatsApp}`}
            target="_blank"
            rel="noreferrer"
            className="w-full rounded-xl bg-[#1b3317] py-2.5 text-xs font-semibold text-[#f9f6ee] transition hover:bg-[#254420]"
          >
            Enviar link por WhatsApp
          </a>

          <button
            type="button"
            onClick={onCerrar}
            className="mt-1 w-full rounded-xl border border-stone-200 py-2 text-xs font-semibold text-stone-600"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}