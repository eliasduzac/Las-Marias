"use client";

import React, { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RotateCw, X } from "lucide-react";
import { buscarClientePorQrToken } from "@/app/actions/fidelidad";
import type { ClienteResumen } from "@/lib/fidelidad-utils";
import TarjetaSocioCard from "@/components/TarjetaSocioCard";
import AvancePuntosBox from "@/components/AvancePuntosBox";

const STORAGE_TOKEN_KEY = "las_marias_qr_token";

export default function MiTarjetaPage() {
  const router = useRouter();
  const [cliente, setCliente] = useState<ClienteResumen | null>(null);
  const [cargando, setCargando] = useState(true);
  const [isRefreshing, startRefresh] = useTransition();

  const cargarSocio = useCallback(async () => {
    const token = window.localStorage.getItem(STORAGE_TOKEN_KEY);
    if (!token) {
      setCargando(false);
      router.replace("/club");
      return;
    }

    const res = await buscarClientePorQrToken(token);
    if (res.ok && res.cliente) {
      setCliente(res.cliente);
    } else {
      window.localStorage.removeItem(STORAGE_TOKEN_KEY);
      router.replace("/club");
    }
    setCargando(false);
  }, [router]);

  useEffect(() => {
    cargarSocio();
  }, [cargarSocio]);

  const handleRefresh = () => {
    startRefresh(async () => {
      await cargarSocio();
    });
  };

  const handleSalir = () => {
    window.localStorage.removeItem(STORAGE_TOKEN_KEY);
    router.push("/");
  };

  if (cargando || !cliente) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f9f6ee] text-sm text-stone-600">
        Cargando tu Tarjeta Las María&apos;s...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f2ec] pb-12 text-stone-900">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-white px-4 py-3.5">
        <button
          type="button"
          onClick={handleSalir}
          aria-label="Salir de la cuenta"
          className="rounded-full p-1.5 text-stone-700 hover:bg-stone-100"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-1.5 text-base font-bold text-stone-900">
          <span>{cliente.puntos_actuales}</span>
          <span className="text-[#e5a93c]">★</span>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={isRefreshing}
          aria-label="Actualizar puntos"
          className="rounded-full p-1.5 text-stone-700 hover:bg-stone-100 disabled:opacity-50"
        >
          <RotateCw
            className={`h-5 w-5 ${isRefreshing ? "animate-spin" : ""}`}
          />
        </button>
      </header>

      <div className="mx-auto max-w-md space-y-5 px-4 pt-5">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-2xl font-bold text-stone-900">Tu Tarjeta</h1>
            <p className="text-xs text-stone-500">
              Socio #{String(cliente.codigo_socio).padStart(6, "0")}
            </p>
          </div>
          <Link
            href="/menu"
            className="rounded-xl bg-[#e35d20] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#c84f18]"
          >
            Ir al menú y precios
          </Link>
        </div>

        <TarjetaSocioCard cliente={cliente} />

        <AvancePuntosBox puntos={cliente.puntos_actuales} meta={100} />

        <div className="flex items-center justify-between pt-2 text-xs text-stone-500">
          <Link href="/club" className="underline underline-offset-4">
            Cambiar de socio
          </Link>
          <button
            type="button"
            onClick={handleSalir}
            className="underline underline-offset-4"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    </main>
  );
}