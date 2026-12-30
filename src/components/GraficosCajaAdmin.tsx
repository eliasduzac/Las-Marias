"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import {
  obtenerEstadisticasCaja,
  type EstadisticasCajaData,
} from "@/app/actions/admin-estadisticas";

const PALETA_TORTA = [
  "#e35d20",
  "#1b3317",
  "#e5a93c",
  "#5a2d16",
  "#4c7c44",
  "#b84314",
  "#8c6d46",
  "#2f5d32",
];

const DIAS_CORTOS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

function toYmd(date: Date) {
  return date.toISOString().slice(0, 10);
}

export default function GraficosCajaAdmin() {
  const hoyStr = useMemo(() => toYmd(new Date()), []);
  const hace7Str = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return toYmd(d);
  }, []);

  const [desde, setDesde] = useState(hace7Str);
  const [hasta, setHasta] = useState(hoyStr);
  const [datos, setDatos] = useState<EstadisticasCajaData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const cargar = (d: string, h: string) => {
    setError(null);
    startTransition(async () => {
      const res = await obtenerEstadisticasCaja({ desde: d, hasta: h });
      if (!res.ok || !res.data) {
        setError(res.error || "No se pudieron cargar los gráficos.");
        return;
      }
      setDatos(res.data);
    });
  };

  useEffect(() => {
    cargar(hace7Str, hoyStr);
  }, [hace7Str, hoyStr]);

  const totalUnidades = useMemo(
    () => (datos?.productos ?? []).reduce((acc, p) => acc + p.cantidad, 0),
    [datos]
  );

  const porcionesTorta = useMemo(() => {
    if (!datos || totalUnidades === 0) return [];
    const r = 72;
    const cx = 96;
    const cy = 96;
    let anguloAcum = -Math.PI / 2;

    return datos.productos.map((prod, idx) => {
      const fraccion = prod.cantidad / totalUnidades;
      const anguloSweep = fraccion * Math.PI * 2;
      const x1 = cx + r * Math.cos(anguloAcum);
      const y1 = cy + r * Math.sin(anguloAcum);
      anguloAcum += anguloSweep;
      const x2 = cx + r * Math.cos(anguloAcum);
      const y2 = cy + r * Math.sin(anguloAcum);
      const largeArc = anguloSweep > Math.PI ? 1 : 0;

      const d =
        datos.productos.length === 1
          ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
          : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;

      return {
        ...prod,
        color: PALETA_TORTA[idx % PALETA_TORTA.length],
        porcentaje: Math.round(fraccion * 100),
        d,
      };
    });
  }, [datos, totalUnidades]);

  const mapaCeldas = useMemo(() => {
    const map = new Map<string, { cantidad: number; montoArs: number }>();
    let maxCant = 1;
    for (const c of datos?.matrizHorarios ?? []) {
      map.set(`${c.diaIndex}-${c.hora}`, {
        cantidad: c.cantidad,
        montoArs: c.montoArs,
      });
      if (c.cantidad > maxCant) maxCant = c.cantidad;
    }
    return { map, maxCant };
  }, [datos]);

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-stone-600">
              Desde
            </label>
            <input
              type="date"
              value={desde}
              max={hasta}
              onChange={(e) => setDesde(e.target.value)}
              className="mt-1 rounded-xl border border-stone-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-stone-600">
              Hasta
            </label>
            <input
              type="date"
              value={hasta}
              min={desde}
              max={hoyStr}
              onChange={(e) => setHasta(e.target.value)}
              className="mt-1 rounded-xl border border-stone-300 px-3 py-1.5 text-sm"
            />
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={() => cargar(desde, hasta)}
            className="rounded-xl bg-[#1b3317] px-4 py-2 text-xs font-semibold text-white hover:bg-[#254420] disabled:opacity-60"
          >
            {isPending ? "Actualizando..." : "Aplicar rango"}
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setDesde(hace7Str);
              setHasta(hoyStr);
              cargar(hace7Str, hoyStr);
            }}
            className="rounded-xl border border-stone-300 bg-[#f9f6ee] px-3 py-2 text-xs font-semibold text-stone-700"
          >
            Última semana
          </button>
        </div>

        {datos && (
          <div className="text-right text-xs text-stone-600">
            <p className="font-bold text-[#1b3317]">
              {datos.totalCompras} compras · $
              {datos.totalMontoArs.toLocaleString("es-AR")}
            </p>
            <p className="text-[11px] text-stone-400">
              {datos.desde} → {datos.hasta}
            </p>
          </div>
        )}
      </section>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Gráfico de torta: productos vendidos */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-[#1b3317]">
            Productos vendidos (cantidades)
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Proporción por unidades registradas en el rango seleccionado.
          </p>

          {porcionesTorta.length === 0 ? (
            <p className="mt-8 text-center text-xs text-stone-500">
              No hay ítems parseables en las compras de este período.
            </p>
          ) : (
            <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
              <svg
                viewBox="0 0 192 192"
                className="h-44 w-44 shrink-0"
                role="img"
                aria-label="Gráfico de torta de productos vendidos"
              >
                {porcionesTorta.map((p) => (
                  <path
                    key={p.nombre}
                    d={p.d}
                    fill={p.color}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                ))}
              </svg>

              <ul className="w-full space-y-2 text-xs">
                {porcionesTorta.map((p) => (
                  <li
                    key={p.nombre}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-2 font-medium text-stone-800">
                      <span
                        className="h-3 w-3 shrink-0 rounded-sm"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="truncate">{p.nombre}</span>
                    </span>
                    <span className="shrink-0 font-mono font-bold text-[#1b3317]">
                      {p.cantidad} ({p.porcentaje}%)
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Mapa de calor: días y horarios pico */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-[#1b3317]">
            Horarios y días pico de compra
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Cantidad de compras por franja horaria y día de la semana.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-center text-[11px]">
              <thead>
                <tr>
                  <th className="p-1 text-left font-semibold text-stone-500">
                    Hora
                  </th>
                  {DIAS_CORTOS.map((dia) => (
                    <th key={dia} className="p-1 font-semibold text-stone-700">
                      {dia}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(datos?.horasActivas ?? []).map((hora) => (
                  <tr key={hora}>
                    <td className="p-1 text-left font-mono text-stone-500">
                      {String(hora).padStart(2, "0")}:00
                    </td>
                    {DIAS_CORTOS.map((dia, diaIdx) => {
                      const celda = mapaCeldas.map.get(`${diaIdx}-${hora}`);
                      const cant = celda?.cantidad || 0;
                      const intensidad =
                        cant === 0
                          ? 0
                          : Math.max(0.18, cant / mapaCeldas.maxCant);

                      return (
                        <td key={dia} className="p-0.5">
                          <div
                            title={`${dia} ${String(hora).padStart(2, "0")}:00 — ${cant} compra(s) ($${(
                              celda?.montoArs || 0
                            ).toLocaleString("es-AR")})`}
                            className="flex h-7 w-full items-center justify-center rounded-md font-mono font-bold"
                            style={{
                              backgroundColor:
                                cant === 0
                                  ? "#f4f2ec"
                                  : `rgba(227, 93, 32, ${intensidad})`,
                              color: intensidad > 0.55 ? "#ffffff" : "#1b3317",
                            }}
                          >
                            {cant > 0 ? cant : "·"}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}