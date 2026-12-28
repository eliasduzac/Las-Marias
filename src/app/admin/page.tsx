"use client";

import React, { Suspense, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  buscarClientePorQrToken,
  crearSocioDesdeAdmin,
} from "@/app/actions/fidelidad";
import { normalizarDni, type ClienteResumen } from "@/lib/fidelidad-utils";
import {
  loginAdmin,
  logoutAdmin,
  verificarSesionAdmin,
} from "@/app/actions/admin-auth";
import {
  buscarClienteAdminCaja,
  registrarMovimientoCaja,
  resolverPedidoQrCaja,
} from "@/app/actions/admin-caja";
import {
  listarProductosAdmin,
  type ProductoAdmin,
} from "@/app/actions/admin-productos";
import EscanerQrCaja from "@/components/EscanerQrCaja";
import GestionProductosAdmin from "@/components/GestionProductosAdmin";

const PESOS_POR_PUNTO = 1000;

function AdminCajaContenido() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pedidoUrl =
    searchParams.get("pedido") ?? searchParams.get("qr") ?? "";
  const pedidoProcesadoRef = useRef<string | null>(null);

  const [autorizado, setAutorizado] = useState<boolean | null>(null);
  const [pin, setPin] = useState("");
  const [pestana, setPestana] = useState<"caja" | "alta" | "productos">("caja");
  const [camaraActiva, setCamaraActiva] = useState(false);

  const [busqueda, setBusqueda] = useState("");
  const [cliente, setCliente] = useState<ClienteResumen | null>(null);

  const [productos, setProductos] = useState<ProductoAdmin[]>([]);
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [montoManual, setMontoManual] = useState("");
  const [puntosExtra, setPuntosExtra] = useState("0");
  const [medioPago, setMedioPago] = useState<"efectivo" | "banco_provincia">(
    "banco_provincia"
  );
  const [nota, setNota] = useState("");

  // Alta rápida en feria (PIN inicial siempre 1111)
  const [altaDni, setAltaDni] = useState("");
  const [altaNombre, setAltaNombre] = useState("");
  const [altaApellido, setAltaApellido] = useState("");
  const [altaEmail, setAltaEmail] = useState("");

  const [mensaje, setMensaje] = useState<{
    tipo: "ok" | "error";
    texto: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const aplicarLecturaQr = async (raw: string, limpiarQueryUrl = false) => {
    const limpio = raw.trim();
    if (!limpio) return;
    setMensaje(null);

    if (limpio.toUpperCase().startsWith("LMORD|")) {
      const res = await resolverPedidoQrCaja(limpio);
      if (!res.ok || !res.pedido) {
        setMensaje({
          tipo: "error",
          texto: res.error || "No se pudo leer el QR de pedido.",
        });
        return;
      }
      setCliente(res.pedido.cliente);
      setCantidades(res.pedido.cantidades);
      setMontoManual(String(res.pedido.totalCalculado));
      setNota(res.pedido.resumenItems);
      setCamaraActiva(false);
      setPestana("caja");
      setMensaje({
        tipo: "ok",
        texto: res.pedido.cliente
          ? `Pedido cargado para ${
              `${res.pedido.cliente.nombre} ${res.pedido.cliente.apellido}`.trim() ||
              `Socio #${String(res.pedido.cliente.codigo_socio).padStart(6, "0")}`
            }. Confirmá el cobro para acreditar.`
          : "Pedido cargado. Buscá o seleccioná el socio por DNI para acreditar puntos.",
      });
      if (limpiarQueryUrl) {
        router.replace("/admin");
      }
      return;
    }

    if (limpio.toUpperCase().startsWith("LASMARIAS:")) {
      const token = limpio.replace(/^LASMARIAS:/i, "").trim();
      const res = await buscarClientePorQrToken(token);
      if (!res.ok || !res.cliente) {
        setCliente(null);
        setMensaje({
          tipo: "error",
          texto: res.error || "No se encontró el socio del QR.",
        });
        return;
      }
      setCliente(res.cliente);
      setCamaraActiva(false);
      if (limpiarQueryUrl) {
        router.replace("/admin");
      }
      return;
    }

    const res = await buscarClienteAdminCaja(limpio);
    if (!res.ok || !res.cliente) {
      setCliente(null);
      setMensaje({
        tipo: "error",
        texto: res.error || "No se encontró el socio.",
      });
      return;
    }
    setCliente(res.cliente);
    setCamaraActiva(false);
    if (limpiarQueryUrl) {
      router.replace("/admin");
    }
  };

  useEffect(() => {
    verificarSesionAdmin().then(async (ok) => {
      setAutorizado(ok);
      if (ok) {
        const res = await listarProductosAdmin();
        if (res.ok && res.productos) setProductos(res.productos);
      }
    });
  }, []);

  useEffect(() => {
    if (!autorizado || !pedidoUrl) return;
    if (pedidoProcesadoRef.current === pedidoUrl) return;
    pedidoProcesadoRef.current = pedidoUrl;

    startTransition(async () => {
      await aplicarLecturaQr(pedidoUrl, true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autorizado, pedidoUrl]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setMensaje(null);
    startTransition(async () => {
      const res = await loginAdmin(pin);
      if (!res.ok) {
        setMensaje({ tipo: "error", texto: res.error || "PIN inválido." });
        return;
      }
      setAutorizado(true);
      setPin("");
      const prodRes = await listarProductosAdmin();
      if (prodRes.ok && prodRes.productos) setProductos(prodRes.productos);
    });
  };

  const handleLogout = () => {
    setCamaraActiva(false);
    pedidoProcesadoRef.current = null;
    startTransition(async () => {
      await logoutAdmin();
      setAutorizado(false);
      setCliente(null);
    });
  };

  const procesarLecturaQr = (raw: string) => {
    startTransition(async () => {
      await aplicarLecturaQr(raw, false);
    });
  };

  const cambiarCantidad = (id: string, delta: number) => {
    setCantidades((prev) => {
      const actual = prev[id] || 0;
      const siguiente = Math.max(0, actual + delta);
      if (siguiente === 0) {
        const copia = { ...prev };
        delete copia[id];
        return copia;
      }
      return { ...prev, [id]: siguiente };
    });
  };

  const productosDisponibles = productos.filter((p) => p.disponible);

  const subtotalProductos = productos.reduce(
    (acc, prod) => acc + Number(prod.precio) * (cantidades[prod.id] || 0),
    0
  );
  const totalCobrar =
    subtotalProductos > 0 ? subtotalProductos : Number(montoManual) || 0;
  const puntosCalculados =
    Math.floor(totalCobrar / PESOS_POR_PUNTO) +
    (parseInt(puntosExtra, 10) || 0);

  const confirmarCompra = () => {
    if (!cliente) return;
    if (puntosCalculados <= 0) {
      setMensaje({
        tipo: "error",
        texto: "Cargá productos o un monto para sumar puntos.",
      });
      return;
    }

    const resumenItems = productos
      .filter((p) => (cantidades[p.id] || 0) > 0)
      .map((p) => `${cantidades[p.id]}x ${p.nombre}`)
      .join(", ");

    setMensaje(null);
    startTransition(async () => {
      const res = await registrarMovimientoCaja({
        clienteId: cliente.id,
        tipo: "compra",
        montoArs: totalCobrar,
        puntos: puntosCalculados,
        medioPago,
        nota: [resumenItems || nota].filter(Boolean).join(" - "),
      });
      if (!res.ok) {
        setMensaje({
          tipo: "error",
          texto: res.error || "No se pudo acreditar.",
        });
        return;
      }
      setCliente({
        ...cliente,
        puntos_actuales: res.nuevoSaldo ?? cliente.puntos_actuales,
      });
      setCantidades({});
      setMontoManual("");
      setPuntosExtra("0");
      setNota("");
      const nombreSocio =
        `${cliente.nombre} ${cliente.apellido}`.trim() ||
        `Socio #${String(cliente.codigo_socio).padStart(6, "0")}`;
      setMensaje({
        tipo: "ok",
        texto: `Acreditados +${puntosCalculados}★ a ${nombreSocio}. Nuevo saldo: ${res.nuevoSaldo}★.`,
      });
    });
  };

  const canjearBeneficio100 = () => {
    if (!cliente) return;
    setMensaje(null);
    startTransition(async () => {
      const res = await registrarMovimientoCaja({
        clienteId: cliente.id,
        tipo: "canje",
        montoArs: 0,
        puntos: -100,
        medioPago: "canje_100",
        nota: "Canje beneficio 100 puntos",
      });
      if (!res.ok) {
        setMensaje({
          tipo: "error",
          texto: res.error || "No se pudo canjear.",
        });
        return;
      }
      setCliente({
        ...cliente,
        puntos_actuales: res.nuevoSaldo ?? cliente.puntos_actuales,
      });
      setMensaje({
        tipo: "ok",
        texto: `Canjeados 100★. Saldo actual: ${res.nuevoSaldo}★.`,
      });
    });
  };

  const handleAltaRapida = (e: React.FormEvent) => {
    e.preventDefault();
    setMensaje(null);
    startTransition(async () => {
      const res = await crearSocioDesdeAdmin({
        dni: altaDni,
        nombre: altaNombre,
        apellido: altaApellido,
        email: altaEmail,
      });
      if (!res.ok || !res.cliente) {
        setMensaje({
          tipo: "error",
          texto: res.error || "No se pudo crear el socio.",
        });
        return;
      }
      setCliente(res.cliente);
      setAltaDni("");
      setAltaNombre("");
      setAltaApellido("");
      setAltaEmail("");
      setPestana("caja");
      setMensaje({
        tipo: "ok",
        texto: `Socio #${String(res.cliente.codigo_socio).padStart(6, "0")} creado con PIN inicial 1111.`,
      });
    });
  };

  if (autorizado === null) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f9f6ee] text-sm text-stone-600">
        Verificando caja...
      </main>
    );
  }

  if (!autorizado) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f9f6ee] px-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
        >
          <h1 className="text-xl font-bold text-[#1b3317]">
            Caja Las María&apos;s
          </h1>
          <p className="mt-1 text-xs text-stone-500">
            {pedidoUrl
              ? "Ingresá el PIN de caja para abrir y cargar el pedido del link."
              : "Ingresá el PIN de caja para operar."}
          </p>
          <input
            type="password"
            required
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="PIN de caja"
            className="mt-4 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#1b3317]"
          />
          <button
            type="submit"
            disabled={isPending}
            className="mt-4 w-full rounded-xl bg-[#1b3317] py-2.5 text-sm font-semibold text-white hover:bg-[#254420]"
          >
            {isPending ? "Ingresando..." : "Entrar a caja"}
          </button>
          {mensaje && (
            <p className="mt-3 text-xs font-medium text-red-700">
              {mensaje.texto}
            </p>
          )}
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f2ec] px-4 py-6 text-stone-900">
      <div className="mx-auto max-w-4xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-5 py-4 shadow-sm">
          <div>
            <h1 className="text-xl font-bold text-[#1b3317]">
              Caja — Club Las María&apos;s
            </h1>
            <p className="text-xs text-stone-500">
              Regla: 1★ cada ${PESOS_POR_PUNTO.toLocaleString("es-AR")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/menu"
              className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700"
            >
              Menú
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Salir
            </button>
          </div>
        </header>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPestana("caja")}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              pestana === "caja"
                ? "bg-[#1b3317] text-white"
                : "bg-white text-stone-700"
            }`}
          >
            Cobrar y acreditar puntos
          </button>
          <button
            type="button"
            onClick={() => {
              setCamaraActiva(false);
              setPestana("alta");
            }}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              pestana === "alta"
                ? "bg-[#1b3317] text-white"
                : "bg-white text-stone-700"
            }`}
          >
            Alta rápida de socio
          </button>
          <button
            type="button"
            onClick={() => {
              setCamaraActiva(false);
              setPestana("productos");
            }}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              pestana === "productos"
                ? "bg-[#1b3317] text-white"
                : "bg-white text-stone-700"
            }`}
          >
            Productos
          </button>
        </div>

        {mensaje && (
          <div
            className={`rounded-2xl border px-4 py-3 text-sm font-medium ${
              mensaje.tipo === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {mensaje.texto}
          </div>
        )}

        {pestana === "alta" ? (
          <form
            onSubmit={handleAltaRapida}
            className="max-w-md space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
          >
            <h2 className="text-base font-bold text-[#1b3317]">
              Nuevo socio en feria / mostrador
            </h2>
            <p className="text-xs text-stone-500">
              Se crea con el DNI del cliente y PIN numérico inicial{" "}
              <strong className="font-mono">1111</strong>. Nombre y apellido
              son opcionales.
            </p>
            <input
              type="text"
              inputMode="numeric"
              maxLength={8}
              required
              value={altaDni}
              onChange={(e) => setAltaDni(normalizarDni(e.target.value))}
              placeholder="DNI (solo números)"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={altaNombre}
                onChange={(e) => setAltaNombre(e.target.value)}
                placeholder="Nombre (opcional)"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={altaApellido}
                onChange={(e) => setAltaApellido(e.target.value)}
                placeholder="Apellido (opcional)"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              type="email"
              value={altaEmail}
              onChange={(e) => setAltaEmail(e.target.value)}
              placeholder="Email (opcional)"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-xl bg-[#e35d20] py-2.5 text-sm font-semibold text-white"
            >
              Crear y seleccionar socio
            </button>
          </form>
        ) : pestana === "productos" ? (
          <GestionProductosAdmin
            productos={productos}
            onCambio={setProductos}
            onMensaje={(msg) => setMensaje(msg)}
          />
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#1b3317]">
                  1. Identificar socio o QR de pedido
                </h2>
                <button
                  type="button"
                  onClick={() => setCamaraActiva((v) => !v)}
                  className="rounded-xl bg-[#1b3317] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {camaraActiva ? "Cerrar cámara" : "Escanear QR"}
                </button>
              </div>

              {camaraActiva && (
                <EscanerQrCaja
                  activo={camaraActiva}
                  onDetectado={(texto) => procesarLecturaQr(texto)}
                />
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="DNI o Numero de Socio"
                  className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => procesarLecturaQr(busqueda)}
                  className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  Buscar
                </button>
              </div>

              {cliente && (
                <div className="rounded-2xl border border-[#1b3317]/20 bg-[#f9f6ee] p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-base font-bold text-[#1b3317]">
                        {`${cliente.nombre} ${cliente.apellido}`.trim() ||
                          "Socio Club Las María's"}
                      </p>
                      <p className="text-xs text-stone-600">
                        DNI {cliente.dni} · Socio #
                        {String(cliente.codigo_socio).padStart(6, "0")}
                      </p>
                    </div>
                    <span className="rounded-lg bg-[#0d0d0d] px-3 py-1 text-sm font-bold text-[#e5a93c]">
                      {cliente.puntos_actuales}★
                    </span>
                  </div>

                  {cliente.puntos_actuales >= 100 && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={canjearBeneficio100}
                      className="mt-3 w-full rounded-xl bg-[#e5a93c] py-2 text-xs font-bold text-black"
                    >
                      Canjear beneficio (-100★)
                    </button>
                  )}
                </div>
              )}
            </section>

            <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-[#1b3317]">
                2. Pedido y cobro
              </h2>

              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {productosDisponibles.map((prod) => {
                  const cant = cantidades[prod.id] || 0;
                  return (
                    <div
                      key={prod.id}
                      className="flex items-center justify-between rounded-xl border border-stone-200 px-3 py-2 text-sm"
                    >
                      <div>
                        <p className="font-semibold">{prod.nombre}</p>
                        <p className="text-xs text-stone-500">
                          ${Number(prod.precio).toLocaleString("es-AR")}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => cambiarCantidad(prod.id, -1)}
                          className="h-7 w-7 rounded-lg border border-stone-300 font-bold"
                        >
                          -
                        </button>
                        <span className="w-5 text-center font-mono text-xs">
                          {cant}
                        </span>
                        <button
                          type="button"
                          onClick={() => cambiarCantidad(prod.id, 1)}
                          className="h-7 w-7 rounded-lg bg-[#1b3317] font-bold text-white"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-stone-600">
                    Monto manual (si no usás ítems)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={montoManual}
                    onChange={(e) => setMontoManual(e.target.value)}
                    placeholder="0"
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-stone-600">
                    Ajuste puntos (+/-)
                  </label>
                  <input
                    type="number"
                    value={puntosExtra}
                    onChange={(e) => setPuntosExtra(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={medioPago}
                  onChange={(e) =>
                    setMedioPago(
                      e.target.value as "efectivo" | "banco_provincia"
                    )
                  }
                  className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
                >
                  <option value="banco_provincia">
                    Banco Provincia / Billetera
                  </option>
                  <option value="efectivo">Efectivo</option>
                </select>
                <input
                  type="text"
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  placeholder="Nota (ej: retiro moto / feria)"
                  className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-[#0d0d0d] px-4 py-3 text-white">
                <div>
                  <p className="text-xs text-stone-400">Total a cobrar</p>
                  <p className="text-xl font-bold">
                    ${totalCobrar.toLocaleString("es-AR")}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-stone-400">A acreditar</p>
                  <p className="text-xl font-bold text-[#e5a93c]">
                    +{Math.max(0, puntosCalculados)}★
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={!cliente || isPending}
                onClick={confirmarCompra}
                className="w-full rounded-xl bg-[#e35d20] py-3 text-sm font-semibold text-white transition hover:bg-[#c84f18] disabled:opacity-50"
              >
                {isPending
                  ? "Registrando..."
                  : "Confirmar cobro y acreditar puntos"}
              </button>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}

export default function AdminCajaPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#f9f6ee] text-sm text-stone-600">
          Cargando caja...
        </main>
      }
    >
      <AdminCajaContenido />
    </Suspense>
  );
}