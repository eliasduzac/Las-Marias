"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { QRCodeSVG } from "qrcode.react";
import { codificarPedidoQr } from "@/lib/pedido-qr";
import { construirLinkPedidoAdmin } from "@/lib/pedido-link";

interface Producto {
  id: string;
  nombre: string;
  descripcion: string | null;
  precio: number;
  categoria: string | null;
  disponible: boolean;
}

const STORAGE_KEY = "las_marias_socio_codigo";
const STORAGE_TOKEN_KEY = "las_marias_qr_token";

export default function MenuPage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [codigoSocio, setCodigoSocio] = useState<string | null>(null);
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [carrito, setCarrito] = useState<Record<string, number>>({});
  const [mostrarQrPedido, setMostrarQrPedido] = useState(false);
  const [copiadoLink, setCopiadoLink] = useState(false);

  useEffect(() => {
    setCodigoSocio(window.localStorage.getItem(STORAGE_KEY));
    setQrToken(window.localStorage.getItem(STORAGE_TOKEN_KEY));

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
      .then(({ data }) => {
        if (data) setProductos(data);
        setCargando(false);
      });
  }, []);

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

  const linkPedidoCaja = useMemo(
    () =>
      construirLinkPedidoAdmin({
        cantidades: carrito,
        qrToken: qrToken || codigoSocio,
      }),
    [carrito, qrToken, codigoSocio]
  );

  const handleCopiarLink = async () => {
    try {
      await navigator.clipboard.writeText(linkPedidoCaja);
      setCopiadoLink(true);
      window.setTimeout(() => setCopiadoLink(false), 2500);
    } catch {
      setCopiadoLink(false);
    }
  };

  const mensajeWhatsApp = encodeURIComponent(
    `Hola! Te paso el link de mi pedido para caja${
      resumenItems ? ` (${resumenItems})` : ""
    } - Total estimado $${totalArs.toLocaleString("es-AR")}:\n${linkPedidoCaja}`
  );

  return (
    <main className="min-h-screen bg-[#f9f6ee] px-4 pb-28 pt-7 text-stone-900">
      <div className="mx-auto max-w-2xl">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#e35d20]">
              Sabores sin Gluten
            </p>
            <h1 className="text-2xl font-bold text-[#1b3317]">
              Menú y precios
            </h1>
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

        {cargando ? (
          <p className="mt-8 text-center text-sm text-stone-500">
            Cargando productos...
          </p>
        ) : productos.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-600">
            No hay productos disponibles para mostrar en este momento.
          </div>
        ) : (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {productos.map((prod) => {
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
              onClick={() => {
                setCopiadoLink(false);
                setMostrarQrPedido(true);
              }}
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
            <h2 className="text-lg font-bold text-[#1b3317]">
              QR de tu pedido
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Mostrá este QR en caja o compartí el link para cargar tu pedido y
              sumar puntos.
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

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleCopiarLink}
                className="w-full rounded-xl border border-[#1b3317]/25 bg-[#f9f6ee] py-2.5 text-xs font-semibold text-[#1b3317] transition hover:bg-stone-100"
              >
                {copiadoLink ? "¡Link copiado!" : "Copiar link para caja"}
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