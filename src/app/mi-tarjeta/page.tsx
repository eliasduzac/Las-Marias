"use client";

import React, { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  actualizarModeloTarjetaSocio,
  buscarClientePorQrToken,
} from "@/app/actions/fidelidad";
import {
  NIVELES_SOCIO,
  obtenerNivelSocio,
  type ClienteResumen,
  type NivelSocioId,
} from "@/lib/fidelidad-utils";
import TarjetaSocioCard from "@/components/TarjetaSocioCard";

const STORAGE_TOKEN_KEY = "las_marias_qr_token";
const META_BENEFICIO = 100;

const ORDEN_NIVELES: NivelSocioId[] = [
  "principiante",
  "respetable",
  "accionista",
];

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

  const saldoCanje = Math.max(0, cliente.puntos_actuales);
  const puntosHistoricos = Math.max(saldoCanje, cliente.puntos_historico);
  const nivelActual = obtenerNivelSocio(puntosHistoricos);

  // Barra de beneficio de 100★ (sobre saldo disponible para canjear)
  const progresoBeneficio = Math.min(
    100,
    Math.round((saldoCanje / META_BENEFICIO) * 100)
  );
  const faltanBeneficio = Math.max(0, META_BENEFICIO - saldoCanje);

  // Evolución de nivel (sobre histórico total)
  let textoNivel = "¡Llegaste al máximo nivel! Tu tarjeta luce en Cacao.";
  if (nivelActual.id === "principiante") {
    textoNivel = `Te faltan ${Math.max(
      0,
      100 - puntosHistoricos
    )}★ históricas para Cliente Respetable (naranja).`;
  } else if (nivelActual.id === "respetable") {
    textoNivel = `Te faltan ${Math.max(
      0,
      300 - puntosHistoricos
    )}★ históricas para Accionista Principal (chocolate).`;
  }

  return (
    <main className="min-h-screen bg-[#f9f6ee] px-4 py-6 text-stone-900">
      <div className="mx-auto max-w-md space-y-5">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#1b3317]">Tu Tarjeta</h1>
            <p className="text-xs text-stone-500">
              {nivelActual.titulo} · Socio #
              {String(cliente.codigo_socio).padStart(6, "0")}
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
          <div className="flex items-center justify-between gap-2">
            <span
              className={`rounded-full border px-3 py-0.5 text-xs font-bold ${nivelActual.badgeClass}`}
            >
              {nivelActual.titulo}
            </span>
            <button
              type="button"
              onClick={cargarTarjeta}
              className="text-xs font-semibold text-[#1b3317] underline"
            >
              Actualizar
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#f9f6ee] p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                Disponibles (beneficio)
              </p>
              <p className="mt-0.5 text-3xl font-extrabold text-[#1b3317]">
                {saldoCanje}★
              </p>
            </div>
            <div className="rounded-xl bg-stone-50 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                Total histórico
              </p>
              <p className="mt-0.5 text-3xl font-extrabold text-[#e35d20]">
                {puntosHistoricos}★
              </p>
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs text-stone-600">
              <span className="font-semibold">Meta beneficio 100★</span>
              <span className="font-mono">{progresoBeneficio}%</span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
              <div
                className="h-full rounded-full bg-[#e5a93c] transition-all"
                style={{ width: `${progresoBeneficio}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-stone-600">
              {faltanBeneficio === 0
                ? "¡Ya alcanzaste los 100★ disponibles! Pedí tu beneficio en caja."
                : `Te faltan ${faltanBeneficio}★ disponibles para canjear tu beneficio de 100 puntos.`}
            </p>
          </div>

          <p className="mt-3 text-xs font-medium text-stone-500">
            {textoNivel}
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-stone-100 pt-3">
            {ORDEN_NIVELES.map((id) => {
              const nivel = NIVELES_SOCIO[id];
              const desbloqueado = puntosHistoricos >= nivel.minPuntos;
              const esActual = nivelActual.id === id;
              const swatchClass =
                id === "accionista"
                  ? "bg-[#3b2314]"
                  : id === "respetable"
                    ? "bg-[#e35d20]"
                    : "bg-[#f3ead6] border border-[#2f4b26]/25";

              return (
                <div
                  key={id}
                  className={`rounded-xl border p-2 text-center ${
                    esActual
                      ? "border-[#1b3317] bg-[#f9f6ee]"
                      : desbloqueado
                        ? "border-stone-200 bg-white"
                        : "border-stone-100 bg-stone-50 opacity-60"
                  }`}
                >
                  <div className="mx-auto mb-1 flex items-center justify-center gap-1">
                    <span className={`h-3 w-3 rounded-full ${swatchClass}`} />
                    <span className="text-[10px] font-bold text-stone-700">
                      {nivel.minPuntos === 0 ? "0★" : `${nivel.minPuntos}★`}
                    </span>
                  </div>
                  <p className="text-[10px] font-bold leading-tight text-stone-800">
                    {nivel.titulo}
                  </p>
                  <p className="mt-0.5 text-[9px] text-stone-500">
                    {esActual
                      ? "Actual"
                      : desbloqueado
                        ? "Desbloqueado"
                        : "Bloqueado"}
                  </p>
                </div>
              );
            })}
          </div>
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