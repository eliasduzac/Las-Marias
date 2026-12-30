"use client";

import React, { useEffect, useRef, useState } from "react";
import type { NivelFidelidad } from "@/lib/sesion-socio";

interface TarjetaInteractivaProps {
  src: string;
  alt: string;
  nivel: NivelFidelidad;
  ringClassName: string;
  nombreSocio: string;
  codigoFormateado: string;
  overlayBgClassName: string;
  overlayTextoClassName: string;
  overlaySubClassName: string;
}

interface DeviceOrientationEventiOS extends DeviceOrientationEvent {
  requestPermission?: () => Promise<"granted" | "denied">;
}

function colorBrilloNivel(nivel: NivelFidelidad): string {
  if (nivel === "accionista") return "rgba(229, 169, 60, 0.34)";
  if (nivel === "respetable") return "rgba(255, 224, 150, 0.30)";
  return "rgba(255, 255, 255, 0.24)";
}

export default function TarjetaInteractiva({
  src,
  alt,
  nivel,
  ringClassName,
  nombreSocio,
  codigoFormateado,
  overlayBgClassName,
  overlayTextoClassName,
  overlaySubClassName,
}: TarjetaInteractivaProps) {
  const contenedorRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [giroActivo, setGiroActivo] = useState(false);
  const [giroSoportado, setGiroSoportado] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(media.matches);
    const onChange = () => setReducedMotion(media.matches);
    media.addEventListener("change", onChange);

    const soporta =
      typeof window !== "undefined" && "DeviceOrientationEvent" in window;
    setGiroSoportado(soporta);

    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!giroActivo || reducedMotion) return;

    let visible = !document.hidden;
    const onVisibility = () => {
      visible = !document.hidden;
    };

    const onOrientation = (event: DeviceOrientationEvent) => {
      if (!visible) return;
      const beta = event.beta ?? 0; // frente/atrás (-180..180)
      const gamma = event.gamma ?? 0; // izquierda/derecha (-90..90)

      // Ángulo cómodo de mano (~45° en beta)
      const normX = Math.max(-1, Math.min(1, gamma / 30));
      const normY = Math.max(-1, Math.min(1, (beta - 45) / 30));

      setTilt({
        rx: Number((-normY * 5).toFixed(2)),
        ry: Number((normX * 5).toFixed(2)),
        gx: Math.round((normX + 1) * 50),
        gy: Math.round((normY + 1) * 50),
      });
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("deviceorientation", onOrientation, true);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("deviceorientation", onOrientation, true);
    };
  }, [giroActivo, reducedMotion]);

  const activarGiroscopio = async () => {
    if (reducedMotion) return;
    const DevOri = window.DeviceOrientationEvent as
      | (typeof DeviceOrientationEvent & {
          requestPermission?: () => Promise<"granted" | "denied">;
        })
      | undefined;

    if (DevOri && typeof DevOri.requestPermission === "function") {
      try {
        const res = await (
          DevOri as unknown as DeviceOrientationEventiOS
        ).requestPermission?.();
        if (res === "granted") setGiroActivo(true);
      } catch {
        // fallback táctil/mouse ya activo
      }
      return;
    }
    setGiroActivo((prev) => !prev);
  };

  const actualizarDesdePuntero = (clientX: number, clientY: number) => {
    if (reducedMotion || giroActivo || !contenedorRef.current) return;
    const rect = contenedorRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = (clientX - rect.left) / rect.width;
    const py = (clientY - rect.top) / rect.height;
    const normX = Math.max(-1, Math.min(1, (px - 0.5) * 2));
    const normY = Math.max(-1, Math.min(1, (py - 0.5) * 2));

    setTilt({
      rx: Number((-normY * 5).toFixed(2)),
      ry: Number((normX * 5).toFixed(2)),
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
    });
  };

  const resetear = () => {
    if (giroActivo) return;
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  const transformStyle = reducedMotion
    ? undefined
    : `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${
        tilt.rx !== 0 || tilt.ry !== 0 ? 1.015 : 1
      })`;

  return (
    <div className="space-y-2">
      <div
        ref={contenedorRef}
        onPointerMove={(e) => actualizarDesdePuntero(e.clientX, e.clientY)}
        onPointerLeave={resetear}
        style={{ transform: transformStyle }}
        className={`relative overflow-hidden rounded-3xl bg-stone-900 transition-transform duration-150 ease-out will-change-transform ${ringClassName}`}
      >
        <img
          src={src}
          alt={alt}
          className="block aspect-[16/10] w-full select-none object-cover"
          draggable={false}
        />

        {!reducedMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-200"
            style={{
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, ${colorBrilloNivel(
                nivel
              )}, transparent 58%)`,
            }}
          />
        )}

        <div
          className={`pointer-events-none absolute bottom-[7%] right-[4%] max-w-[54%] rounded-2xl border px-3.5 py-2 text-right backdrop-blur-xs sm:px-4 sm:py-2.5 ${overlayBgClassName}`}
        >
          <p
            className={`truncate text-xs font-extrabold leading-tight sm:text-sm ${overlayTextoClassName}`}
          >
            {nombreSocio || "Socio Las María's"}
          </p>
          <p
            className={`mt-0.5 font-mono text-[10px] font-bold tracking-wider sm:text-xs ${overlaySubClassName}`}
          >
            SOCIO {codigoFormateado}
          </p>
        </div>
      </div>

      {giroSoportado && !reducedMotion && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={activarGiroscopio}
            className="rounded-full border border-stone-300 bg-white px-3 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
          >
            {giroActivo ? "Movimiento con celu: ON" : "Activar movimiento con celu"}
          </button>
        </div>
      )}
    </div>
  );
}