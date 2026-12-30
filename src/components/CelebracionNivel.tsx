"use client";

import React from "react";
import { etiquetaNivel, type NivelFidelidad } from "@/lib/sesion-socio";

interface CelebracionNivelProps {
  nivel: NivelFidelidad | null;
  onCerrar: () => void;
}

export default function CelebracionNivel({
  nivel,
  onCerrar,
}: CelebracionNivelProps) {
  if (!nivel || nivel === "principiante") return null;

  const esAccionista = nivel === "accionista";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-3xl border border-[#e5a93c]/50 bg-[#1b3317] p-6 text-center text-[#f9f6ee] shadow-2xl">
        <p className="text-xs font-bold uppercase tracking-widest text-[#e5a93c]">
          ¡Nuevo nivel desbloqueado!
        </p>
        <h2 className="mt-2 text-2xl font-extrabold">
          {etiquetaNivel(nivel)}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#f9f6ee]/85">
          {esAccionista
            ? "Llegaste a los 300★ históricos. Tu tarjeta pasó a edición Cacao con insignia de Accionista."
            : "Llegaste a los 100★ históricos. Tu tarjeta pasó a edición Ámbar y ya podés elegir entre los 5 modelos."}
        </p>

        <button
          type="button"
          onClick={onCerrar}
          className="mt-6 w-full rounded-xl bg-[#e5a93c] py-3 text-sm font-extrabold text-stone-950 hover:bg-[#f0b84d]"
        >
          Ver mi nueva tarjeta
        </button>
      </div>
    </div>
  );
}