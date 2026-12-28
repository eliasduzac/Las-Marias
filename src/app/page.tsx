"use client";

import React, { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loginAdmin } from "@/app/actions/admin-auth";

const STORAGE_TOKEN_KEY = "las_marias_qr_token";

export default function HomeEntryPage() {
  const router = useRouter();
  const [tieneToken, setTieneToken] = useState(false);
  const toquesLogoRef = useRef<{ count: number; timer: number | null }>({
    count: 0,
    timer: null,
  });

  // Modal de PIN para "Acceso caja"
  const [mostrarModalPin, setMostrarModalPin] = useState(false);
  const [pinCaja, setPinCaja] = useState("");
  const [errorPin, setErrorPin] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_TOKEN_KEY);
    setTieneToken(Boolean(saved && saved.trim().length > 0));
  }, []);

  const handleLogoTap = () => {
    const ref = toquesLogoRef.current;
    ref.count += 1;
    if (ref.timer) window.clearTimeout(ref.timer);
    if (ref.count >= 5) {
      ref.count = 0;
      router.push("/admin");
      return;
    }
    ref.timer = window.setTimeout(() => {
      ref.count = 0;
    }, 1500);
  };

  const abrirModalCaja = () => {
    setErrorPin(null);
    setPinCaja("");
    setMostrarModalPin(true);
  };

  const handleConfirmarPin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorPin(null);

    startTransition(async () => {
      const res = await loginAdmin(pinCaja);
      if (!res.ok) {
        setErrorPin(res.error || "PIN de caja incorrecto.");
        return;
      }
      setMostrarModalPin(false);
      setPinCaja("");
      router.push("/admin");
    });
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#f9f6ee] px-5 py-10 text-stone-900">
      <div className="w-full max-w-md rounded-3xl border border-[#2f4b26]/15 bg-white p-7 text-center shadow-sm">
        <button
          type="button"
          onClick={handleLogoTap}
          aria-label="Logo Las María's"
          className="mx-auto mb-4 block rounded-full focus:outline-none"
        >
          <img
            src="/icon-192x192.png"
            alt="Logo Las María's"
            className="h-24 w-24 rounded-full object-contain shadow-sm"
          />
        </button>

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
          {tieneToken ? (
            <Link
              href="/mi-tarjeta"
              className="rounded-xl bg-[#1b3317] px-5 py-3.5 text-sm font-semibold text-[#f9f6ee] transition hover:bg-[#254420]"
            >
              Ver mi tarjeta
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

        {tieneToken && (
          <div className="mt-4">
            <Link
              href="/club"
              className="text-xs font-medium text-[#e35d20] underline underline-offset-4"
            >
              Cambiar de cuenta o registrar otro DNI
            </Link>
          </div>
        )}

        <div className="mt-6 border-t border-stone-100 pt-3">
          <button
            type="button"
            onClick={abrirModalCaja}
            className="text-[11px] text-stone-400 transition hover:text-stone-600"
          >
            Acceso caja
          </button>
        </div>
      </div>

      {mostrarModalPin && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleConfirmarPin}
            className="w-full max-w-xs rounded-3xl bg-white p-6 text-left shadow-xl"
          >
            <h2 className="text-lg font-bold text-[#1b3317]">Acceso caja</h2>
            <p className="mt-1 text-xs text-stone-500">
              Ingresá el PIN de caja para entrar a administración.
            </p>

            <input
              type="password"
              inputMode="numeric"
              autoFocus
              required
              value={pinCaja}
              onChange={(e) => setPinCaja(e.target.value)}
              placeholder="PIN de caja"
              className="mt-4 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
            />

            {errorPin && (
              <p className="mt-2 text-xs font-medium text-red-700">
                {errorPin}
              </p>
            )}

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setMostrarModalPin(false)}
                className="flex-1 rounded-xl border border-stone-300 py-2.5 text-xs font-semibold text-stone-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="flex-1 rounded-xl bg-[#1b3317] py-2.5 text-xs font-semibold text-white hover:bg-[#254420] disabled:opacity-60"
              >
                {isPending ? "Verificando..." : "Entrar"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}