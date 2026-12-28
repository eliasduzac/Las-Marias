"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";

interface Producto {
  id: string;
  nombre: string;
  descripcion: string | null;
  precio: number;
  categoria: string | null;
  disponible: boolean;
}

const STORAGE_KEY = "las_marias_socio_codigo";

export default function MenuPage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [tieneSocio, setTieneSocio] = useState(false);

  useEffect(() => {
    setTieneSocio(Boolean(window.localStorage.getItem(STORAGE_KEY)));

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

  return (
    <main className="min-h-screen bg-[#f9f6ee] px-4 py-7 text-stone-900">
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
              href={tieneSocio ? "/mi-tarjeta" : "/club"}
              className="rounded-xl bg-[#1b3317] px-4 py-2 text-xs font-semibold text-[#f9f6ee] hover:bg-[#254420]"
            >
              {tieneSocio ? "Mi tarjeta" : "Club Las María's"}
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
            {productos.map((prod) => (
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

                <p className="mt-4 text-base font-extrabold text-[#1b3317]">
                  ${Number(prod.precio).toLocaleString("es-AR")}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}