"use client";

import React, { useState } from "react";
import { QRCodeSVG } from "qrcode.react";

interface ModalQrSocioProps {
  abierto: boolean;
  onCerrar: () => void;
  qrToken: string;
  codigoSocio: number;
  nombreCompleto: string;
  puntosActuales: number;
}

export default function ModalQrSocio({
  abierto,
  onCerrar,
  qrToken,
  codigoSocio,
  nombreCompleto,
  puntosActuales,
}: ModalQrSocioProps) {
  const [modoLectura, setModoLectura] = useState(true);

  if (!abierto) return null;

  const valorQr = `LASMARIAS:${qrToken}`;

  return (
    <div
      className={`fixed inset-0 z-40 flex items-center justify-center p-4 transition-colors ${
        modoLectura ? "bg-black/90" : "bg-black/70 backdrop-blur-xs"
      }`}
    >
      <div className="w-full max-w-sm rounded-3xl border-2 border-[#1b3317] bg-white p-6 text-center shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#e35d20]">
            Pase rápido en caja
          </span>
          <button
            type="button"
            onClick={() => setModoLectura((v) => !v)}
            className="rounded-full border border-stone-300 px-2.5 py-0.5 text-[10px] font-semibold text-stone-700 hover:bg-stone-100"
          >
            {modoLectura ? "Fondo normal" : "Alto contraste"}
          </button>
        </div>

        <h2 className="mt-2 text-lg font-extrabold text-[#1b3317]">
          {nombreCompleto || `Socio #${String(codigoSocio).padStart(6, "0")}`}
        </h2>
        <p className="mt-0.5 text-xs text-stone-600">
          Saldo canjeable:{" "}
          <strong className="text-stone-950">{puntosActuales}★</strong>
        </p>

        <div className="mt-4 flex justify-center rounded-2xl border-2 border-stone-900 bg-white p-5">
          <QRCodeSVG
            value={valorQr}
            size={228}
            level="H"
            bgColor="#ffffff"
            fgColor="#000000"
          />
        </div>

        <p className="mt-3 text-[11px] font-medium text-stone-600">
          Tip: si hay sol o poca luz en la feria, subí el brillo del celu.
        </p>
        <p className="mt-1 font-mono text-[11px] text-stone-400">
          #{String(codigoSocio).padStart(6, "0")}
        </p>

        <button
          type="button"
          onClick={onCerrar}
          className="mt-4 w-full rounded-xl bg-[#1b3317] py-3 text-sm font-semibold text-[#f9f6ee] hover:bg-[#254420]"
        >
          Listo, cerrar
        </button>
      </div>
    </div>
  );
}