"use client";

import React, { useState, useTransition } from "react";
import {
  actualizarProductoAdmin,
  crearProductoAdmin,
  eliminarProductoAdmin,
  type ProductoAdmin,
} from "@/app/actions/admin-productos";

interface GestionProductosAdminProps {
  productos: ProductoAdmin[];
  onCambio: (productosActualizados: ProductoAdmin[]) => void;
  onMensaje: (msg: { tipo: "ok" | "error"; texto: string }) => void;
}

export default function GestionProductosAdmin({
  productos,
  onCambio,
  onMensaje,
}: GestionProductosAdminProps) {
  const [editandoId, setEditandoId] = useState<string | null>(null);

  const [nombre, setNombre] = useState("");
  const [categoria, setCategoria] = useState("");
  const [precio, setPrecio] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [disponible, setDisponible] = useState(true);

  const [isPending, startTransition] = useTransition();

  const limpiarForm = () => {
    setEditandoId(null);
    setNombre("");
    setCategoria("");
    setPrecio("");
    setDescripcion("");
    setDisponible(true);
  };

  const empezarEdicion = (prod: ProductoAdmin) => {
    setEditandoId(prod.id);
    setNombre(prod.nombre);
    setCategoria(prod.categoria ?? "");
    setPrecio(String(prod.precio));
    setDescripcion(prod.descripcion ?? "");
    setDisponible(prod.disponible);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const precioNum = Number(precio);

    startTransition(async () => {
      if (editandoId) {
        const res = await actualizarProductoAdmin({
          id: editandoId,
          nombre,
          categoria,
          precio: precioNum,
          descripcion,
          disponible,
        });
        if (!res.ok || !res.producto) {
          onMensaje({
            tipo: "error",
            texto: res.error || "No se pudo guardar el producto.",
          });
          return;
        }
        onCambio(
          productos.map((p) => (p.id === editandoId ? res.producto! : p))
        );
        onMensaje({ tipo: "ok", texto: "Producto actualizado." });
        limpiarForm();
        return;
      }

      const res = await crearProductoAdmin({
        nombre,
        categoria,
        precio: precioNum,
        descripcion,
        disponible,
      });
      if (!res.ok || !res.producto) {
        onMensaje({
          tipo: "error",
          texto: res.error || "No se pudo crear el producto.",
        });
        return;
      }
      onCambio([res.producto, ...productos]);
      onMensaje({ tipo: "ok", texto: "Producto agregado al catálogo." });
      limpiarForm();
    });
  };

  const handleEliminar = (prod: ProductoAdmin) => {
    const confirmar = window.confirm(
      `¿Eliminar "${prod.nombre}"? Esta acción no se puede deshacer.`
    );
    if (!confirmar) return;

    startTransition(async () => {
      const res = await eliminarProductoAdmin(prod.id);
      if (!res.ok) {
        onMensaje({
          tipo: "error",
          texto: res.error || "No se pudo eliminar.",
        });
        return;
      }
      onCambio(productos.filter((p) => p.id !== prod.id));
      if (editandoId === prod.id) limpiarForm();
      onMensaje({ tipo: "ok", texto: `"${prod.nombre}" eliminado.` });
    });
  };

  const handleToggleDisponible = (prod: ProductoAdmin) => {
    startTransition(async () => {
      const res = await actualizarProductoAdmin({
        id: prod.id,
        nombre: prod.nombre,
        categoria: prod.categoria ?? "",
        precio: Number(prod.precio),
        descripcion: prod.descripcion ?? "",
        disponible: !prod.disponible,
      });
      if (!res.ok || !res.producto) {
        onMensaje({
          tipo: "error",
          texto: res.error || "No se pudo cambiar disponibilidad.",
        });
        return;
      }
      onCambio(productos.map((p) => (p.id === prod.id ? res.producto! : p)));
    });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm lg:col-span-1"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1b3317]">
            {editandoId ? "Editar producto" : "Nuevo producto"}
          </h2>
          {editandoId && (
            <button
              type="button"
              onClick={limpiarForm}
              className="text-xs font-semibold text-stone-500 underline"
            >
              Cancelar
            </button>
          )}
        </div>

        <input
          type="text"
          required
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Nombre (ej: Chipá x6)"
          className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
        />

        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            placeholder="Categoría (Dulce / Salado)"
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={1}
            step="1"
            required
            value={precio}
            onChange={(e) => setPrecio(e.target.value)}
            placeholder="Precio ARS"
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
        </div>

        <textarea
          rows={2}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Descripción (opcional)"
          className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
        />

        <label className="flex items-center gap-2 text-xs font-semibold text-stone-700">
          <input
            type="checkbox"
            checked={disponible}
            onChange={(e) => setDisponible(e.target.checked)}
            className="h-4 w-4 rounded border-stone-300"
          />
          Disponible en menú y caja
        </label>

        <button
          type="submit"
          disabled={isPending}
          className="w-full rounded-xl bg-[#e35d20] py-2.5 text-sm font-semibold text-white hover:bg-[#c84f18] disabled:opacity-50"
        >
          {isPending
            ? "Guardando..."
            : editandoId
              ? "Guardar cambios"
              : "Agregar producto"}
        </button>
      </form>

      <div className="space-y-2.5 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm lg:col-span-2">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1b3317]">
            Catálogo ({productos.length})
          </h2>
        </div>

        {productos.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500">
            Todavía no hay productos cargados.
          </p>
        ) : (
          <div className="divide-y divide-stone-100">
            {productos.map((prod) => (
              <div
                key={prod.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-bold text-stone-900">
                      {prod.nombre}
                    </p>
                    {prod.categoria && (
                      <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-stone-600">
                        {prod.categoria}
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleToggleDisponible(prod)}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        prod.disponible
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-stone-200 text-stone-600"
                      }`}
                    >
                      {prod.disponible ? "Disponible" : "Oculto"}
                    </button>
                  </div>
                  {prod.descripcion && (
                    <p className="mt-0.5 text-xs text-stone-500">
                      {prod.descripcion}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="mr-2 font-mono text-sm font-bold text-[#1b3317]">
                    ${Number(prod.precio).toLocaleString("es-AR")}
                  </span>
                  <button
                    type="button"
                    onClick={() => empezarEdicion(prod)}
                    className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleEliminar(prod)}
                    className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}