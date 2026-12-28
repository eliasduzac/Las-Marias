"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  actualizarEmailYPinSocio,
  iniciarSesionSocio,
  registrarOBuscarCliente,
} from "@/app/actions/fidelidad";
import {
  normalizarDni,
  normalizarPin,
  type ClienteResumen,
} from "@/lib/fidelidad-utils";

const STORAGE_TOKEN_KEY = "las_marias_qr_token";

export default function ClubPage() {
  const router = useRouter();
  const [modo, setModo] = useState<"registro" | "ingreso" | "actualizar">(
    "registro"
  );
  const [isPending, startTransition] = useTransition();

  const [dni, setDni] = useState("");
  const [pinRegistro, setPinRegistro] = useState("");
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [email, setEmail] = useState("");

  const [dniIngreso, setDniIngreso] = useState("");
  const [pinIngreso, setPinIngreso] = useState("");

  const [dniAct, setDniAct] = useState("");
  const [pinActual, setPinActual] = useState("1111");
  const [nuevoPin, setNuevoPin] = useState("");
  const [emailAct, setEmailAct] = useState("");

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [avisoExistente, setAvisoExistente] = useState<string | null>(null);
  const [socioCreado, setSocioCreado] = useState<ClienteResumen | null>(null);

  const guardarYEntrar = (cliente: ClienteResumen) => {
    window.localStorage.setItem(STORAGE_TOKEN_KEY, cliente.qr_token);
    router.push("/mi-tarjeta");
  };

  const handleRegistro = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setAvisoExistente(null);
    setSocioCreado(null);

    startTransition(async () => {
      const res = await registrarOBuscarCliente({
        dni,
        nombre,
        apellido,
        email,
        pin: pinRegistro,
      });

      if (!res.ok) {
        if (res.yaExiste) {
          setAvisoExistente(
            res.error ||
              "Ese DNI ya está cargado como socio. Te recomendamos cargar tu mail y cambiar tu PIN."
          );
          setDniAct(normalizarDni(dni));
          setPinActual("1111");
          if (res.cliente?.email) setEmailAct(res.cliente.email);
          return;
        }
        setErrorMsg(res.error || "No se pudo completar el registro.");
        return;
      }

      if (res.cliente) {
        window.localStorage.setItem(STORAGE_TOKEN_KEY, res.cliente.qr_token);
        setSocioCreado(res.cliente);
      }
    });
  };

  const handleIngreso = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setAvisoExistente(null);

    startTransition(async () => {
      const res = await iniciarSesionSocio({
        dni: dniIngreso,
        pin: pinIngreso,
      });
      if (!res.ok || !res.cliente) {
        setErrorMsg(res.error || "DNI o PIN incorrecto.");
        return;
      }
      guardarYEntrar(res.cliente);
    });
  };

  const handleActualizar = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setAvisoExistente(null);

    startTransition(async () => {
      const res = await actualizarEmailYPinSocio({
        dni: dniAct,
        pinActual,
        nuevoPin,
        email: emailAct,
      });
      if (!res.ok || !res.cliente) {
        setErrorMsg(res.error || "No se pudieron guardar los cambios.");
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

        <div className="mt-5 grid grid-cols-3 rounded-xl bg-stone-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setModo("registro");
              setErrorMsg(null);
              setAvisoExistente(null);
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
              setAvisoExistente(null);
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
          <button
            type="button"
            onClick={() => {
              setModo("actualizar");
              setErrorMsg(null);
              setAvisoExistente(null);
              setSocioCreado(null);
            }}
            className={`rounded-lg py-2 transition ${
              modo === "actualizar"
                ? "bg-[#1b3317] text-white"
                : "text-stone-600"
            }`}
          >
            Cambiar PIN
          </button>
        </div>

        {socioCreado ? (
          <div className="mt-6 rounded-2xl border border-[#1b3317]/20 bg-[#f9f6ee] p-5 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#e35d20]">
              ¡Cuenta lista!
            </p>
            <p className="mt-1 text-lg font-bold text-[#1b3317]">
              {`${socioCreado.nombre} ${socioCreado.apellido}`.trim() ||
                "Socio Club Las María's"}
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
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  DNI (sin puntos)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  required
                  value={dni}
                  onChange={(e) => setDni(normalizarDni(e.target.value))}
                  placeholder="35123456"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  PIN (4 números)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={pinRegistro}
                  onChange={(e) => setPinRegistro(normalizarPin(e.target.value))}
                  placeholder="1234"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Nombre (opcional)
                </label>
                <input
                  type="text"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="María"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Apellido (opcional)
                </label>
                <input
                  type="text"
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

            {avisoExistente && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                <p className="font-semibold">{avisoExistente}</p>
                <button
                  type="button"
                  onClick={() => {
                    setModo("actualizar");
                    setAvisoExistente(null);
                  }}
                  className="mt-3 w-full rounded-xl bg-[#1b3317] py-2 text-xs font-semibold text-white"
                >
                  Cargar mi mail y cambiar PIN (desde 1111)
                </button>
              </div>
            )}
          </form>
        ) : modo === "ingreso" ? (
          <form onSubmit={handleIngreso} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700">
                DNI (sin puntos)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                required
                value={dniIngreso}
                onChange={(e) => setDniIngreso(normalizarDni(e.target.value))}
                placeholder="Ej: 35123456"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700">
                PIN de 4 dígitos
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                required
                value={pinIngreso}
                onChange={(e) => setPinIngreso(normalizarPin(e.target.value))}
                placeholder="••••"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-xl bg-[#1b3317] py-3 text-sm font-semibold text-white transition hover:bg-[#254420] disabled:opacity-60"
            >
              {isPending ? "Verificando..." : "Ingresar a mi tarjeta"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleActualizar} className="mt-5 space-y-4">
            <p className="rounded-xl bg-[#f9f6ee] px-3 py-2 text-xs text-stone-600">
              Si te dieron de alta en caja, tu PIN inicial es{" "}
              <strong className="font-mono">1111</strong>. Completá tu correo y
              elegí tu PIN personal.
            </p>

            <div>
              <label className="block text-xs font-semibold text-stone-700">
                DNI (sin puntos)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                required
                value={dniAct}
                onChange={(e) => setDniAct(normalizarDni(e.target.value))}
                placeholder="35123456"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  PIN actual
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={pinActual}
                  onChange={(e) => setPinActual(normalizarPin(e.target.value))}
                  placeholder="1111"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Nuevo PIN (4 núm.)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={nuevoPin}
                  onChange={(e) => setNuevoPin(normalizarPin(e.target.value))}
                  placeholder="4321"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700">
                Correo electrónico
              </label>
              <input
                type="email"
                required
                value={emailAct}
                onChange={(e) => setEmailAct(e.target.value)}
                placeholder="maria@ejemplo.com"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-xl bg-[#e35d20] py-3 text-sm font-semibold text-white transition hover:bg-[#c84f18] disabled:opacity-60"
            >
              {isPending ? "Guardando..." : "Guardar correo y nuevo PIN"}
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