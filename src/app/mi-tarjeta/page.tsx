"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  buscarClientePorQrToken,
  actualizarModeloTarjetaSocio,
} from "@/app/actions/fidelidad";
import {
  normalizarModeloTarjeta,
  type ClienteResumen,
} from "@/lib/fidelidad-utils";
import {
  calcularNivelPorHistorico,
  etiquetaNivel,
  guardarSesionSocio,
  leerSesionSocio,
  limpiarSesionSocio,
  type NivelFidelidad,
} from "@/lib/sesion-socio";
import ModalQrSocio from "@/components/ModalQrSocio";
import CelebracionNivel from "@/components/CelebracionNivel";
import TarjetaInteractiva from "@/components/TarjetaInteractiva";

const MODELOS = [1, 2, 3, 4, 5] as const;

function rutaTarjeta(nivel: NivelFidelidad, modelo: number): string {
  if (nivel === "accionista") return `/images/tarjeta-accionista-${modelo}.png`;
  if (nivel === "respetable") return `/images/tarjeta-respetable-${modelo}.png`;
  return `/images/tarjeta-modelo-${modelo}.png`;
}

function estilosNivel(nivel: NivelFidelidad) {
  if (nivel === "accionista") {
    return {
      ring: "ring-2 ring-[#e5a93c]/70 shadow-[0_18px_40px_-12px_rgba(229,169,60,0.35)]",
      badge: "bg-[#2c1810] text-[#e5a93c] border border-[#e5a93c]/40",
      barra: "bg-[#e5a93c]",
      metaTexto: "Nivel máximo alcanzado",
      overlayTexto: "text-[#f9f6ee]",
      overlaySub: "text-[#e5a93c]",
      overlayBg: "bg-[#1b0f0a]/75 border-white/15",
    };
  }
  if (nivel === "respetable") {
    return {
      ring: "ring-2 ring-[#e35d20]/60 shadow-[0_18px_40px_-12px_rgba(227,93,32,0.35)]",
      badge: "bg-[#e35d20]/15 text-[#b84314] border border-[#e35d20]/30",
      barra: "bg-[#e35d20]",
      metaTexto: "Faltan para Accionista (300★)",
      overlayTexto: "text-white",
      overlaySub: "text-[#ffe7b3]",
      overlayBg: "bg-[#3d180a]/70 border-white/20",
    };
  }
  return {
    ring: "ring-1 ring-[#1b3317]/25 shadow-[0_16px_36px_-14px_rgba(27,51,23,0.28)]",
    badge: "bg-[#1b3317]/10 text-[#1b3317] border border-[#1b3317]/20",
    barra: "bg-[#1b3317]",
    metaTexto: "Faltan para Respetable (100★)",
    overlayTexto: "text-[#1b3317]",
    overlaySub: "text-[#b84314]",
    overlayBg: "bg-[#f9f6ee]/85 border-[#1b3317]/15",
  };
}

export default function MiTarjetaPage() {
  const [cliente, setCliente] = useState<ClienteResumen | null>(null);
  const [codigoInput, setCodigoInput] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [errorLogin, setErrorLogin] = useState<string | null>(null);
  const [mostrarQr, setMostrarQr] = useState(false);
  const [nivelCelebrar, setNivelCelebrar] = useState<NivelFidelidad | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  const evaluarSubidaNivel = (cli: ClienteResumen) => {
    const nivelActual = calcularNivelPorHistorico(cli.puntos_historico);
    const sesion = leerSesionSocio();
    const orden: Record<NivelFidelidad, number> = {
      principiante: 0,
      respetable: 1,
      accionista: 2,
    };

    if (
      sesion.ultimoNivel &&
      orden[nivelActual] > orden[sesion.ultimoNivel]
    ) {
      setNivelCelebrar(nivelActual);
    }

    guardarSesionSocio({
      codigoSocio: cli.codigo_socio,
      qrToken: cli.qr_token,
      ultimoNivel: nivelActual,
    });
  };

  useEffect(() => {
    const sesion = leerSesionSocio();
    if (sesion.codigoSocio) setCodigoInput(sesion.codigoSocio);

    if (sesion.qrToken) {
      startTransition(async () => {
        const res = await buscarClientePorQrToken(sesion.qrToken!);
        if (res.ok && res.cliente) {
          setCliente(res.cliente);
          evaluarSubidaNivel(res.cliente);
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorLogin(null);

    const tokenOcodigo = codigoInput.trim();
    if (!tokenOcodigo) {
      setErrorLogin("Ingresá tu código o token de socio.");
      return;
    }

    startTransition(async () => {
      const tokenLimpio = tokenOcodigo.replace(/^LASMARIAS:/i, "").trim();
      const res = await buscarClientePorQrToken(tokenLimpio);
      if (!res.ok || !res.cliente) {
        setErrorLogin(
          res.error ||
            "No se pudo validar tu tarjeta. Verificá el token o ingresá desde /club."
        );
        return;
      }

      setCliente(res.cliente);
      evaluarSubidaNivel(res.cliente);
    });
  };

  const handleCambiarModelo = (modelo: number) => {
    if (!cliente) return;
    const modeloAnterior = cliente.modelo_tarjeta;
    const normalizado = normalizarModeloTarjeta(modelo);
    setCliente({ ...cliente, modelo_tarjeta: normalizado });
    startTransition(async () => {
      const res = await actualizarModeloTarjetaSocio({
        qrToken: cliente.qr_token,
        modelo: normalizado,
      });
      if (!res.ok) {
        setCliente((prev) =>
          prev ? { ...prev, modelo_tarjeta: modeloAnterior } : prev
        );
        return;
      }
      if (res.cliente) {
        setCliente(res.cliente);
      }
    });
  };

  const handleSalir = () => {
    limpiarSesionSocio();
    setCliente(null);
    setPinInput("");
    setMostrarQr(false);
  };

  const nivel = useMemo(
    () =>
      cliente ? calcularNivelPorHistorico(cliente.puntos_historico) : "principiante",
    [cliente]
  );

  const tema = useMemo(() => estilosNivel(nivel), [nivel]);

  const progresoInfo = useMemo(() => {
    if (!cliente) return { porcentaje: 0, faltan: 100 };
    const hist = cliente.puntos_historico;
    if (hist >= 300) return { porcentaje: 100, faltan: 0 };
    if (hist >= 100) {
      return {
        porcentaje: Math.min(100, Math.round(((hist - 100) / 200) * 100)),
        faltan: Math.max(0, 300 - hist),
      };
    }
    return {
      porcentaje: Math.min(100, Math.round((hist / 100) * 100)),
      faltan: Math.max(0, 100 - hist),
    };
  }, [cliente]);

  if (!cliente) {
    return (
      <main className="min-h-screen bg-[#f9f6ee] px-4 py-10 text-stone-900">
        <div className="mx-auto max-w-sm rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-[#e35d20]">
            Club Las María&apos;s
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#1b3317]">
            Mi tarjeta
          </h1>
          <p className="mt-1 text-xs text-stone-500">
            Ingresá tu token de socio (o abrí tu sesión desde Club) para ver tu
            tarjeta y sumar puntos.
          </p>

          <form onSubmit={handleLogin} className="mt-5 space-y-3">
            <input
              type="text"
              required
              value={codigoInput}
              onChange={(e) => setCodigoInput(e.target.value)}
              placeholder="Token de socio (ej. LASMARIAS:...)"
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="PIN (opcional)"
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-xl bg-[#1b3317] py-3 text-sm font-semibold text-white hover:bg-[#254420]"
            >
              {isPending ? "Validando..." : "Ver mi tarjeta"}
            </button>
          </form>

          {errorLogin && (
            <p className="mt-3 text-xs font-semibold text-red-700">
              {errorLogin}
            </p>
          )}

          <div className="mt-5 flex justify-between text-xs font-semibold text-[#1b3317]">
            <Link href="/menu" className="underline">
              Ir al menú
            </Link>
            <Link href="/club" className="underline">
              Hacerme socio
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const nombreCompleto = `${cliente.nombre} ${cliente.apellido}`.trim();
  const codigoFormateado = `#${String(cliente.codigo_socio).padStart(6, "0")}`;

  return (
    <main className="min-h-screen bg-[#f9f6ee] px-4 py-7 text-stone-900">
      <CelebracionNivel
        nivel={nivelCelebrar}
        onCerrar={() => setNivelCelebrar(null)}
      />

      <ModalQrSocio
        abierto={mostrarQr}
        onCerrar={() => setMostrarQr(false)}
        qrToken={cliente.qr_token}
        codigoSocio={cliente.codigo_socio}
        nombreCompleto={nombreCompleto}
        puntosActuales={cliente.puntos_actuales}
      />

      <div className="mx-auto max-w-xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span
              className={`inline-block rounded-full px-3 py-0.5 text-xs font-bold ${tema.badge}`}
            >
              {etiquetaNivel(nivel)}
            </span>
            <h1 className="mt-1 text-xl font-extrabold text-[#1b3317]">
              {nombreCompleto || `Socio ${codigoFormateado}`}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/menu"
              className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800"
            >
              Menú
            </Link>
            <button
              type="button"
              onClick={handleSalir}
              className="rounded-xl bg-stone-900 px-3 py-2 text-xs font-semibold text-white"
            >
              Salir
            </button>
          </div>
        </header>

        <TarjetaInteractiva
          src={rutaTarjeta(nivel, cliente.modelo_tarjeta)}
          alt={`Tarjeta ${etiquetaNivel(nivel)} modelo ${cliente.modelo_tarjeta}`}
          nivel={nivel}
          ringClassName={tema.ring}
          nombreSocio={nombreCompleto}
          codigoFormateado={codigoFormateado}
          overlayBgClassName={tema.overlayBg}
          overlayTextoClassName={tema.overlayTexto}
          overlaySubClassName={tema.overlaySub}
        />

        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
              Saldo canjeable
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#1b3317]">
              {cliente.puntos_actuales}★
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">
              Se usa al canjear en caja
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
              Histórico de nivel
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#e35d20]">
              {cliente.puntos_historico}★
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">
              No baja al canjear premios
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-700">
            <span>{tema.metaTexto}</span>
            <span>
              {progresoInfo.faltan > 0
                ? `${progresoInfo.faltan}★ restantes`
                : "¡Listo!"}
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
            <div
              className={`h-full rounded-full transition-all ${tema.barra}`}
              style={{ width: `${progresoInfo.porcentaje}%` }}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-bold text-[#1b3317]">
            Elegí el diseño de tu tarjeta
          </p>
          <div className="mt-3 grid grid-cols-5 gap-2">
            {MODELOS.map((num) => {
              const activa = cliente.modelo_tarjeta === num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleCambiarModelo(num)}
                  className={`overflow-hidden rounded-xl border-2 transition ${
                    activa
                      ? "scale-[1.02] border-[#e35d20]"
                      : "border-transparent opacity-75 hover:opacity-100"
                  }`}
                >
                  <img
                    src={rutaTarjeta(nivel, num)}
                    alt={`Modelo ${num}`}
                    className="aspect-[16/10] w-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        </section>

        <button
          type="button"
          onClick={() => setMostrarQr(true)}
          className="w-full rounded-2xl bg-[#1b3317] py-3.5 text-sm font-bold text-[#f9f6ee] shadow-sm hover:bg-[#254420]"
        >
          Mostrar mi QR de socio en caja
        </button>
      </div>
    </main>
  );
}