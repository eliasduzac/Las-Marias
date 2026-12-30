"use client";

import React, { useEffect, useState } from "react";

export default function RegistroPwaOffline() {
  const [sinConexion, setSinConexion] = useState(false);

  useEffect(() => {
    setSinConexion(!navigator.onLine);

    const onOffline = () => setSinConexion(true);
    const onOnline = () => setSinConexion(false);

    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // ignorar si el entorno no permite SW
      });
    }

    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  if (!sinConexion) return null;

  return (
    <div className="fixed inset-x-0 top-0 z-50 bg-amber-900 px-3 py-1.5 text-center text-xs font-semibold text-amber-50">
      Sin señal — trabajando en modo local (los cobros de caja se pueden
      encolar y sincronizar al volver).
    </div>
  );
}