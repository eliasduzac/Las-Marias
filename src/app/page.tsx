"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

const STORAGE_KEY = "las_marias_socio_codigo";

export default function HomeEntryPage() {
  const [codigoGuardado, setCodigoGuardado] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) setCodigoGuardado(saved);
  }, []);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#f9f6ee] px-5 py-10 text-stone-900">
      <div className="w-full max-w-md rounded-3xl border border-[#2f4b26]/15 bg-white p-7 text-center shadow-sm">
        <img
          src="/icon-192x192.png"
          alt="Logo Las María's"
          className="mx-auto mb-4 h-24 w-24 rounded-full object-contain shadow-sm"
        />

        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#e35d20]">
          Sabores sin Gluten
        </p>
        <h1 className="mt-2 text-3xl font-bold text-[#1b3317]">
          Las María&apos;s
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-stone-600">
          ¿Querés sumar puntos y ver tu tarjeta de{" "}
          <strong className="text-stone-900">Club Las María&apos;s</strong>, o
          preferís ir directo al menú para ver productos y precios?
        </p>

        <div className="mt-7 flex flex-col gap-3">
          {codigoGuardado ? (
            <Link
              href="/mi-tarjeta"
              className="rounded-xl bg-[#1b3317] px-5 py-3.5 text-sm font-semibold text-[#f9f6ee] transition hover:bg-[#254420]"
            >
              Ver mi tarjeta (#{codigoGuardado})
            </Link>
          ) : (
            <Link
              href="/club"
              className="rounded-xl bg-[#1b3317] px-5 py-3.5 text-sm font-semibold text-[#f9f6ee] transition hover:bg-[#254420]"
            >
              Club Las María&apos;s — Abrir cuenta / Iniciar sesión
            </Link>
          )}

          <Link
            href="/menu"
            className="rounded-xl border border-stone-300 bg-[#f9f6ee] px-5 py-3.5 text-sm font-semibold text-stone-800 transition hover:bg-stone-200/70"
          >
            Ir directo al menú y precios
          </Link>
        </div>

        {codigoGuardado && (
          <div className="mt-4">
            <Link
              href="/club"
              className="text-xs font-medium text-[#e35d20] underline underline-offset-4"
            >
              Cambiar de cuenta o registrar otro DNI
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}