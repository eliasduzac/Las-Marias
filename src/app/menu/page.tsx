"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { QRCodeSVG } from "qrcode.react";
import { codificarPedidoQr } from "@/lib/pedido-qr";
import { construirLinkPedidoAdmin } from "@/lib/pedido-link";
import { crearPedidoQrCompartible } from "@/app/actions/pedidos-qr";
import { leerSesionSocio } from "@/lib/sesion-socio";

interface Producto {
  id: string;
  nombre: string;
  descripcion: string | null;
  precio: number;
  categoria: string | null;
  disponible: boolean;
}

const STORAGE_MENU_CACHE = "las_marias_menu_cache";

export default function MenuPage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [offlineMode, setOfflineMode] = useState(false);
  const [categoriaActiva, setCategoriaActiva] = useState<string>("Todas");
  const [codigoSocio, setCodigoSocio] = useState<string | null>(null);
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [carrito, setCarrito] = useState<Record<string, number>>({});
  const [mostrarQrPedido, setMostrarQrPedido] = useState(false);
  const [linkCompartible, setLinkCompartible] = useState<string>("");
  const [generandoLink, setGenerandoLink] = useState(false);
  const [errorLink, setErrorLink] = useState<string | null>(null);
  const [copiadoLink, setCopiadoLink] = useState(false);

  useEffect(() => {
    const sesion = leerSesionSocio();
    setCodigoSocio(sesion.codigoSocio);
    setQrToken(sesion.qrToken);

    const cachedRaw = window.localStorage.getItem(STORAGE_MENU_CACHE);
    if (cachedRaw) {
      try {
        const cached = JSON.parse(cachedRaw) as Producto[];
        if (Array.isArray(cached) && cached.length > 0) {
          setProductos(cached);
          setCargando(false);
        }
      } catch {
        // ignorar caché corrupto
      }
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) {
      setCargando(false);
      return;
    }

    const supabase = createClient(url, anonKey);
    supabase
      .from("productos")
      .select("id, nombre, descripcion, precio, categoria, disponible")
      .eq("disponible", true)
      .order("categoria", { ascending: true })
      .then(({ data, error }) => {
        if (error) {
          setOfflineMode(true);
        } else if (data) {
          setProductos(data);
          setOfflineMode(false);
          window.localStorage.setItem(STORAGE_MENU_CACHE, JSON.stringify(data));
        }
        setCargando(false);
      });
  }, []);

  const categorias = useMemo(() => {
    const set = new Set<string>();
    for (const p of productos) {
      if (p.categoria) set.add(p.categoria);
    }
    return ["Todas", ...Array.from(set)];
  }, [productos]);

  const productosFiltrados = useMemo(() => {
    if (categoriaActiva === "Todas") return productos;
    return productos.filter((p) => p.categoria === categoriaActiva);
  }, [productos, categoriaActiva]);

  const cambiarCantidad = (id: string, delta: number) => {
    setCarrito((prev) => {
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

  const totalItems = useMemo(
    () => Object.values(carrito).reduce((acc, c) => acc + c, 0),
    [carrito]
  );

  const totalArs = useMemo(
    () =>
      productos.reduce(
        (acc, prod) => acc + Number(prod.precio) * (carrito[prod.id] || 0),
        0
      ),
    [productos, carrito]
  );

  const resumenItems = useMemo(
    () =>
      productos
        .filter((p) => (carrito[p.id] || 0) > 0)
        .map((p) => `${carrito[p.id]}x ${p.nombre}`)
        .join(", "),
    [productos, carrito]
  );

  const qrPayload = useMemo(
    () => codificarPedidoQr({ codigoSocio, cantidades: carrito }),
    [codigoSocio, carrito]
  );

  const abrirModalPedido = async () => {
    setCopiadoLink(false);
    setErrorLink(null);
    setGenerandoLink(true);
    setMostrarQrPedido(true);

    const fallbackLink = construirLinkPedidoAdmin({
      cantidades: carrito,
      qrToken: qrToken || codigoSocio,
    });

    const res = await crearPedidoQrCompartible({
      cantidades: carrito,
      qrToken,
      codigoSocio,
    });

    if (res.ok && res.codigoCorto) {
      const origin = window.location.origin;
      setLinkCompartible(
        `${origin}/admin?pedido=${encodeURIComponent(res.codigoCorto)}`
      );
    } else {
      setLinkCompartible(fallbackLink);
      if (res.error) setErrorLink(res.error);
    }
    setGenerandoLink(false);
  };

  const handleCopiarLink = async () => {
    if (!linkCompartible) return;
    try {
      await navigator.clipboard.writeText(linkCompartible);
      setCopiadoLink(true);
      window.setTimeout(() => setCopiadoLink(false), 2500);
    } catch {
      setCopiadoLink(false);
    }
  };

  const mensajeWhatsApp = encodeURIComponent(
    `Hola! Te paso el link de mi pedido para caja${
      resumenItems ? ` (${resumenItems})` : ""
    } - Total estimado $${totalArs.toLocaleString("es-AR")}:\n${linkCompartible}`
  );

  return (
    <main className="min-h-screen bg-[#f9f6ee] px-4 pb-28 pt-7 text-stone-900">
      <div className="mx-auto max-w-2xl">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#e35d20]">
              Sabores sin Gluten
            </p>
            <h1 className="text-2xl font-bold text-[#1b3317]">Menú y precios</h1>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
            >
              Inicio
            </Link>
            <Link
              href={codigoSocio ? "/mi-tarjeta" : "/club"}
              className="rounded-xl bg-[#1b3317] px-4 py-2 text-xs font-semibold text-[#f9f6ee] hover:bg-[#254420]"
            >
              {codigoSocio ? "Mi tarjeta" : "Club Las María's"}
            </Link>
          </div>
        </header>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#1b3317]/15 bg-white px-4 py-2.5 text-xs text-stone-700">
          <span>
            Cada <strong>$1.000</strong> sumás <strong>1★</strong> · A los{" "}
            <strong>100★</strong> tenés beneficio en caja.
          </span>
          {offlineMode && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-900">
              Modo caché
            </span>
          )}
        </div>

        {categorias.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {categorias.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoriaActiva(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  categoriaActiva === cat
                    ? "bg-[#1b3317] text-white"
                    : "border border-stone-300 bg-white text-stone-700"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {cargando ? (
          <p className="mt-8 text-center text-sm text-stone-500">
            Cargando productos...
          </p>
        ) : productosFiltrados.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-600">
            No hay productos disponibles para mostrar en este momento.
          </div>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {productosFiltrados.map((prod) => {
              const cant = carrito[prod.id] || 0;
              return (
                <article
                  key={prod.id}
                  className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
                >
                  <div>
                    {prod.categoria && (
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-[#e35d20]">
                        {prod.categoria}
                      </span>
                    )}
                    <h2 className="mt-0.5 text-base font-bold text-stone-900">
                      {prod.nombre}
                    </h2>
                    {prod.descripcion && (
                      <p className="mt-1 text-xs text-stone-600">
                        {prod.descripcion}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <p className="text-base font-extrabold text-[#1b3317]">
                      ${Number(prod.precio).toLocaleString("es-AR")}
                    </p>

                    <div className="flex items-center gap-2">
                      {cant > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => cambiarCantidad(prod.id, -1)}
                            className="h-8 w-8 rounded-lg border border-stone-300 font-bold text-stone-800"
                          >
                            -
                          </button>
                          <span className="w-5 text-center font-mono text-sm font-semibold">
                            {cant}
                          </span>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => cambiarCantidad(prod.id, 1)}
                        className="rounded-lg bg-[#1b3317] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#254420]"
                      >
                        {cant > 0 ? "+" : "Agregar"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {totalItems > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-white/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
            <div>
              <p className="text-xs text-stone-500">
                {totalItems} {totalItems === 1 ? "producto" : "productos"}
              </p>
              <p className="text-lg font-extrabold text-[#1b3317]">
                ${totalArs.toLocaleString("es-AR")}
              </p>
            </div>
            <button
              type="button"
              onClick={abrirModalPedido}
              className="rounded-xl bg-[#e35d20] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#c84f18]"
            >
              Generar QR de pedido
            </button>
          </div>
        </div>
      )}

      {mostrarQrPedido && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl">
            <h2 className="text-lg font-bold text-[#1b3317]">QR de tu pedido</h2>
            <p className="mt-1 text-xs text-stone-500">
              Mostrá este QR en caja o compartí el link temporal (24 h).
            </p>

            <div className="mt-4 flex justify-center rounded-2xl border border-stone-200 bg-white p-4">
              <QRCodeSVG value={qrPayload} size={190} level="M" />
            </div>

            <p className="mt-3 text-sm font-bold text-stone-900">
              Total estimado: ${totalArs.toLocaleString("es-AR")}
            </p>
            <p className="mt-0.5 text-xs text-stone-500">
              {codigoSocio
                ? `Socio vinculado: #${codigoSocio}`
                : "Sin socio vinculado (podés indicar tu DNI en caja)"}
            </p>

            {errorLink && (
              <p className="mt-2 rounded-lg bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-900">
                {errorLink}
              </p>
            )}

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                disabled={generandoLink || !linkCompartible}
                onClick={handleCopiarLink}
                className="w-full rounded-xl border border-[#1b3317]/25 bg-[#f9f6ee] py-2.5 text-xs font-semibold text-[#1b3317] transition hover:bg-stone-100 disabled:opacity-60"
              >
                {generandoLink
                  ? "Generando link..."
                  : copiadoLink
                    ? "¡Link copiado!"
                    : "Copiar link para caja"}
              </button>

              <a
                href={`https://wa.me/?text=${mensajeWhatsApp}`}
                target="_blank"
                rel="noreferrer"
                className="w-full rounded-xl bg-[#254420] py-2.5 text-center text-xs font-semibold text-[#f9f6ee] transition hover:bg-[#1b3317]"
              >
                Compartir link por WhatsApp
              </a>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setCarrito({})}
                className="flex-1 rounded-xl border border-stone-300 py-2.5 text-xs font-semibold text-stone-700"
              >
                Vaciar carrito
              </button>
              <button
                type="button"
                onClick={() => setMostrarQrPedido(false)}
                className="flex-1 rounded-xl bg-[#1b3317] py-2.5 text-xs font-semibold text-white"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}