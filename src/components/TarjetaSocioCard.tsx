"use client";

import React from "react";
import { QRCodeSVG } from "qrcode.react";
import type { ClienteResumen } from "@/lib/fidelidad-utils";

interface TarjetaSocioCardProps {
  cliente: ClienteResumen;
}

export default function TarjetaSocioCard({ cliente }: TarjetaSocioCardProps) {
  const codigoFormateado = String(cliente.codigo_socio).padStart(6, "0");
  const qrPayload = `LASMARIAS:${codigoFormateado}`;

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-2xl border border-[#2f4b26]/20 bg-[#f9f6ee] shadow-lg">
        <img
          src="/images/tarjeta-las-marias.png"
          alt="Tarjeta Las María's Sin Gluten"
          className="aspect-[1.6/1] w-full object-cover"
        />
        <div className="flex items-center justify-between gap-3 border-t border-[#2f4b26]/15 bg-[#1b3317] px-4 py-3 text-[#f9f6ee]">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {cliente.nombre} {cliente.apellido}
            </p>
            <p className="text-xs text-[#f9f6ee]/75">DNI {cliente.dni}</p>
          </div>
          <div className="shrink-0 rounded-lg bg-[#f9f6ee]/15 px-3 py-1 text-right">
            <p className="text-[10px] uppercase tracking-wider text-[#f3b63f]">
              Socio
            </p>
            <p className="font-mono text-sm font-bold">#{codigoFormateado}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="rounded-xl border border-stone-200 bg-white p-3">
          <QRCodeSVG
            value={qrPayload}
            size={180}
            level="M"
            includeMargin={false}
          />
        </div>
        <p className="mt-3 font-mono text-sm tracking-[0.22em] text-stone-700">
          {codigoFormateado}
        </p>
        <p className="mt-1 text-xs text-stone-500">
          Mostrá este QR en caja o indicá tu DNI
        </p>
      </div>
    </div>
  );
}