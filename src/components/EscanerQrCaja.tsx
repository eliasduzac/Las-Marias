"use client";

import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";

interface EscanerQrCajaProps {
  activo: boolean;
  onDetectado: (texto: string) => void;
}

export default function EscanerQrCaja({
  activo,
  onDetectado,
}: EscanerQrCajaProps) {
  const containerId = "las-marias-qr-reader";
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const ultimoTextoRef = useRef<string>("");
  const [errorCamara, setErrorCamara] = useState<string | null>(null);

  useEffect(() => {
    if (!activo) return;

    let mounted = true;
    const html5QrCode = new Html5Qrcode(containerId);
    scannerRef.current = html5QrCode;
    setErrorCamara(null);

    html5QrCode
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          if (!mounted) return;
          if (decodedText === ultimoTextoRef.current) return;
          ultimoTextoRef.current = decodedText;
          onDetectado(decodedText);
          window.setTimeout(() => {
            ultimoTextoRef.current = "";
          }, 2500);
        },
        () => {}
      )
      .catch(() => {
        if (mounted) {
          setErrorCamara(
            "No se pudo abrir la cámara. Revisá permisos o usá la búsqueda por DNI."
          );
        }
      });

    return () => {
      mounted = false;
      const inst = scannerRef.current;
      scannerRef.current = null;
      if (inst) {
        inst
          .stop()
          .then(() => inst.clear())
          .catch(() => {});
      }
    };
  }, [activo, onDetectado]);

  return (
    <div className="space-y-2">
      <div
        id={containerId}
        className="overflow-hidden rounded-2xl border border-stone-300 bg-black"
      />
      {errorCamara && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {errorCamara}
        </p>
      )}
    </div>
  );
}