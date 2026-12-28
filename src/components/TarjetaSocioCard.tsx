"use client";

import React from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  MODELOS_TARJETA,
  normalizarModeloTarjeta,
  obtenerImagenTarjeta,
  obtenerNivelSocio,
  type ClienteResumen,
} from "@/lib/fidelidad-utils";

interface TarjetaSocioCardProps {
  cliente: ClienteResumen;
  onCambiarModelo?: () => void;
  cambiandoModelo?: boolean;
}

export default function TarjetaSocioCard({
  cliente,
  onCambiarModelo,
  cambiandoModelo = false,
}: TarjetaSocioCardProps) {
  const codigoFormateado = String(cliente.codigo_socio).padStart(6, "0");
  const qrPayload = `LASMARIAS:${cliente.qr_token}`;
  const nombreCompleto =
    `${cliente.nombre} ${cliente.apellido}`.trim() || "Socio Club Las María's";

  const modeloId = normalizarModeloTarjeta(cliente.modelo_tarjeta);
  const modeloInfo = MODELOS_TARJETA[modeloId];
  const puntosHistoricos = Math.max(
    cliente.puntos_actuales,
    cliente.puntos_historico
  );
  const nivelInfo = obtenerNivelSocio(puntosHistoricos);
  const imagenSrc = obtenerImagenTarjeta(modeloId, puntosHistoricos);

  const barraFooterClass =
    nivelInfo.id === "accionista"
      ? "bg-[#2b180e] text-[#f9f6ee] border-[#f5d08a]/20"
      : nivelInfo.id === "respetable"
        ? "bg-[#8c350d] text-[#fff7ed] border-[#f5d08a]/20"
        : "bg-[#1b3317] text-[#f9f6ee] border-[#2f4b26]/15";

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-2xl border border-[#2f4b26]/20 bg-[#f9f6ee] shadow-lg">
        <div className="absolute left-3 top-3 z-10">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold shadow-sm backdrop-blur-sm ${nivelInfo.badgeClass}`}
          >
            {nivelInfo.titulo}
          </span>
        </div>

        <img
          src={imagenSrc}
          alt={`Tarjeta Las María's — ${nivelInfo.titulo} · ${modeloInfo.nombre}`}
          className="aspect-[1.6/1] w-full object-cover transition-all duration-300"
        />

        <div
          className={`flex items-center justify-between gap-3 border-t px-4 py-3 ${barraFooterClass}`}
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{nombreCompleto}</p>
            <p className="text-[11px] opacity-80">
              {nivelInfo.titulo} · Diseño #{modeloInfo.id} ({modeloInfo.nombre})
            </p>
          </div>
          <div className="shrink-0 rounded-lg bg-white/15 px-3 py-1 text-right">
            <p className="text-[10px] uppercase tracking-wider text-[#f3b63f]">
              Socio
            </p>
            <p className="font-mono text-sm font-bold">#{codigoFormateado}</p>
          </div>
        </div>
      </div>

      {onCambiarModelo && (
        <button
          type="button"
          disabled={cambiandoModelo}
          onClick={onCambiarModelo}
          className="w-full rounded-xl border border-[#1b3317]/25 bg-white py-2.5 text-xs font-semibold text-[#1b3317] shadow-sm transition hover:bg-[#f9f6ee] disabled:opacity-60"
        >
          {cambiandoModelo
            ? "Cambiando diseño..."
            : "Cambiar diseño de tarjeta"}
        </button>
      )}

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
          #{codigoFormateado}
        </p>
        <p className="mt-1 text-xs text-stone-500">
          Mostrá este QR en caja para identificarte
        </p>
      </div>
    </div>
  );
}