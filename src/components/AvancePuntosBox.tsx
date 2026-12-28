"use client";

import React, { useState } from "react";

interface AvancePuntosBoxProps {
  puntos: number;
  meta?: number;
}

export default function AvancePuntosBox({
  puntos,
  meta = 100,
}: AvancePuntosBoxProps) {
  const [mostrarBeneficios, setMostrarBeneficios] = useState(false);

  const segurosPuntos = Math.max(0, puntos);
  const porcentaje = Math.min(100, Math.round((segurosPuntos / meta) * 100));
  const faltantes = Math.max(0, meta - segurosPuntos);

  return (
    <section className="rounded-2xl bg-[#0d0d0d] p-5 text-white shadow-md">
      <p className="text-xs font-semibold tracking-[0.2em] text-stone-400">
        AVANCE
      </p>

      <div className="mt-2 flex items-baseline gap-1">
        <span className="text-4xl font-bold tracking-tight">{segurosPuntos}</span>
        <span className="text-lg font-semibold text-[#e5a93c]">
          /{meta}★
        </span>
      </div>

      <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#3a2e14]">
        <div
          className="h-full rounded-full bg-[#e5a93c] transition-all duration-300"
          style={{ width: `${porcentaje}%` }}
        />
      </div>

      <p className="mt-3 text-sm text-[#e5a93c]">
        {faltantes === 0 ? (
          <span className="font-semibold">
            ¡Llegaste a los {meta}★! Ya podés canjear tu beneficio en caja.
          </span>
        ) : (
          <>
            <span className="font-bold text-white">{faltantes}★</span> para el
            siguiente beneficio
          </>
        )}
      </p>

      <button
        type="button"
        onClick={() => setMostrarBeneficios((prev) => !prev)}
        className="mt-4 rounded-full border border-white/70 px-5 py-2 text-sm font-medium text-white transition hover:bg-white hover:text-black"
      >
        {mostrarBeneficios ? "Ocultar beneficios" : "Mirá los beneficios"}
      </button>

      {mostrarBeneficios && (
        <div className="mt-4 rounded-xl border border-white/15 bg-white/5 p-4 text-sm text-stone-200">
          <p className="font-semibold text-[#e5a93c]">
            Beneficios Club Las María&apos;s
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-stone-300">
            <li>100 puntos: beneficio especial Sin Gluten a elección en caja.</li>
            <li>Acumulás puntos en compras en mostrador, feria o pedidos por WhatsApp.</li>
            <li>Presentá tu QR o confirmá tu DNI al pagar.</li>
          </ul>
        </div>
      )}
    </section>
  );
}