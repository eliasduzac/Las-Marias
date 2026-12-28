"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  buscarClientePorDniOCodigo,
  registrarOBuscarCliente,
} from "@/app/actions/fidelidad";
import { normalizarDni, type ClienteResumen } from "@/lib/fidelidad-utils";

const STORAGE_KEY = "las_marias_socio_codigo";

export default function ClubPage() {
  const router = useRouter();
  const [modo, setModo] = useState<"registro" | "ingreso">("registro");
  const [isPending, startTransition] = useTransition();

  const [dni, setDni] = useState("");
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [email, setEmail] = useState("");
  const [consultaIngreso, setConsultaIngreso] = useState("");

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [socioCreado, setSocioCreado] = useState<ClienteResumen | null>(null);

  const guardarYEntrar = (cliente: ClienteResumen) => {
    window.localStorage.setItem(STORAGE_KEY, String(cliente.codigo_socio));
    router.push("/mi-tarjeta");
  };

  const handleRegistro = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSocioCreado(null);

    startTransition(async () => {
      const res = await registrarOBuscarCliente({
        dni,
        nombre,
        apellido,
        email,
      });
      if (!res.ok || !res.cliente) {
        setErrorMsg(res.error || "No se pudo completar el registro.");
        return;
      }
      window.localStorage.setItem(
        STORAGE_KEY,
        String(res.cliente.codigo_socio)
      );
      setSocioCreado(res.cliente);
    });
  };

  const handleIngreso = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    startTransition(async () => {
      const res = await buscarClientePorDniOCodigo(consultaIngreso);
      if (!res.ok || !res.cliente) {
        setErrorMsg(res.error || "No encontramos esa cuenta.");
        return;
      }
      guardarYEntrar(res.cliente);
    });
  };

  return (
    <main className="min-h-screen bg-[#f9f6ee] px-4 py-8 text-stone-900">
      <div className="mx-auto w-full max-w-md rounded-3xl border border-[#2f4b26]/15 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-[#1b3317]">
            Club Las María&apos;s
          </h1>
          <Link
            href="/menu"
            className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
          >
            Ver menú
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-2 rounded-xl bg-stone-100 p-1 text-sm font-semibold">
          <button
            type="button"
            onClick={() => {
              setModo("registro");
              setErrorMsg(null);
            }}
            className={`rounded-lg py-2 transition ${
              modo === "registro"
                ? "bg-[#1b3317] text-white"
                : "text-stone-600"
            }`}
          >
            Abrir cuenta
          </button>
          <button
            type="button"
            onClick={() => {
              setModo("ingreso");
              setErrorMsg(null);
              setSocioCreado(null);
            }}
            className={`rounded-lg py-2 transition ${
              modo === "ingreso"
                ? "bg-[#1b3317] text-white"
                : "text-stone-600"
            }`}
          >
            Iniciar sesión
          </button>
        </div>

        {socioCreado ? (
          <div className="mt-6 rounded-2xl border border-[#1b3317]/20 bg-[#f9f6ee] p-5 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#e35d20]">
              ¡Cuenta lista!
            </p>
            <p className="mt-1 text-lg font-bold text-[#1b3317]">
              {socioCreado.nombre} {socioCreado.apellido}
            </p>
            <p className="mt-3 text-xs text-stone-600">Tu número de socio es:</p>
            <p className="mt-1 font-mono text-3xl font-extrabold text-[#1b3317]">
              #{String(socioCreado.codigo_socio).padStart(6, "0")}
            </p>
            <button
              type="button"
              onClick={() => guardarYEntrar(socioCreado)}
              className="mt-5 w-full rounded-xl bg-[#1b3317] py-3 text-sm font-semibold text-white hover:bg-[#254420]"
            >
              Ver mi Tarjeta Las María&apos;s
            </button>
          </div>
        ) : modo === "registro" ? (
          <form onSubmit={handleRegistro} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700">
                DNI (solo números, sin puntos)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                required
                value={dni}
                onChange={(e) => setDni(normalizarDni(e.target.value))}
                placeholder="Ej: 35123456"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Nombre
                </label>
                <input
                  type="text"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="María"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Apellido
                </label>
                <input
                  type="text"
                  required
                  value={apellido}
                  onChange={(e) => setApellido(e.target.value)}
                  placeholder="Gómez"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700">
                Correo electrónico (opcional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="maria@ejemplo.com"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-xl bg-[#e35d20] py-3 text-sm font-semibold text-white transition hover:bg-[#c84f18] disabled:opacity-60"
            >
              {isPending ? "Creando cuenta..." : "Crear mi cuenta"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleIngreso} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700">
                DNI o número de socio
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={consultaIngreso}
                onChange={(e) =>
                  setConsultaIngreso(normalizarDni(e.target.value))
                }
                placeholder="Ej: 35123456 o 260001"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-xl bg-[#1b3317] py-3 text-sm font-semibold text-white transition hover:bg-[#254420] disabled:opacity-60"
            >
              {isPending ? "Buscando..." : "Ingresar a mi tarjeta"}
            </button>
          </form>
        )}

        {errorMsg && (
          <p className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {errorMsg}
          </p>
        )}
      </div>
    </main>
  );
}