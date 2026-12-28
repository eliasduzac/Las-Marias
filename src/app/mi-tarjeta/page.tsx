"use client";

import React, { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  actualizarModeloTarjetaSocio,
  buscarClientePorQrToken,
} from "@/app/actions/fidelidad";
import type { ClienteResumen } from "@/lib/fidelidad-utils";
import TarjetaSocioCard from "@/components/TarjetaSocioCard";

const STORAGE_TOKEN_KEY = "las_marias_qr_token";
const META_PUNTOS = 100;

export default function MiTarjetaPage() {
  const router = useRouter();
  const [cliente, setCliente] = useState<ClienteResumen | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const cargarTarjeta = async () => {
    const token = window.localStorage.getItem(STORAGE_TOKEN_KEY);
    if (!token) {
      router.replace("/club");
      return;
    }

    setCargando(true);
    setErrorMsg(null);
    const res = await buscarClientePorQrToken(token);
    if (!res.ok || !res.cliente) {
      window.localStorage.removeItem(STORAGE_TOKEN_KEY);
      router.replace("/club");
      return;
    }
    setCliente(res.cliente);
    setCargando(false);
  };

  useEffect(() => {
    cargarTarjeta();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCambiarModelo = () => {
    if (!cliente) return;
    setErrorMsg(null);
    startTransition(async () => {
      const res = await actualizarModeloTarjetaSocio({
        qrToken: cliente.qr_token,
      });
      if (!res.ok || !res.cliente) {
        setErrorMsg(res.error || "No se pudo cambiar el diseño.");
        return;
      }
      setCliente(res.cliente);
    });
  };

  if (cargando) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f9f6ee] text-sm text-stone-600">
        Cargando tu tarjeta...
      </main>
    );
  }

  if (!cliente) return null;

  const progreso = Math.min(
    100,
    Math.round((cliente.puntos_actuales / META_PUNTOS) * 100)
  );
  const faltan = Math.max(0, META_PUNTOS - cliente.puntos_actuales);

  return (
    <main className="min-h-screen bg-[#f9f6ee] px-4 py-6 text-stone-900">
      <div className="mx-auto max-w-md space-y-5">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#1b3317]">Tu Tarjeta</h1>
            <p className="text-xs text-stone-500">
              Socio #{String(cliente.codigo_socio).padStart(6, "0")}
            </p>
          </div>
          <Link
            href="/menu"
            className="rounded-xl bg-[#e35d20] px-4 py-2 text-xs font-semibold text-white hover:bg-[#c84f18]"
          >
            Ir al menú y precios
          </Link>
        </header>

        <TarjetaSocioCard
          cliente={cliente}
          onCambiarModelo={handleCambiarModelo}
          cambiandoModelo={isPending}
        />

        {errorMsg && (
          <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {errorMsg}
          </p>
        )}

        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Saldo de estrellas
            </span>
            <button
              type="button"
              onClick={cargarTarjeta}
              className="text-xs font-semibold text-[#1b3317] underline"
            >
              Actualizar
            </button>
          </div>
          <p className="mt-1 text-4xl font-extrabold text-[#1b3317]">
            {cliente.puntos_actuales}★
          </p>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
            <div
              className="h-full rounded-full bg-[#e5a93c] transition-all"
              style={{ width: `${progreso}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-stone-600">
            {faltan === 0
              ? "¡Ya alcanzaste los 100★! Pedí tu beneficio en caja."
              : `Te faltan ${faltan}★ para canjear tu beneficio de 100 puntos.`}
          </p>
        </section>

        <div className="flex items-center justify-between text-xs text-stone-500">
          <Link href="/" className="underline">
            Inicio
          </Link>
          <Link href="/club" className="underline">
            Cambiar de cuenta
          </Link>
        </div>
      </div>
    </main>
  );
}