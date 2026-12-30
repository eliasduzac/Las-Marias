export type NivelFidelidad = "principiante" | "respetable" | "accionista";

export interface SesionSocioLocal {
  codigoSocio: string | null;
  qrToken: string | null;
  ultimoNivel: NivelFidelidad | null;
}

const KEYS = {
  codigoSocio: "las_marias_socio_codigo",
  qrToken: "las_marias_qr_token",
  ultimoNivel: "las_marias_ultimo_nivel",
} as const;

export function calcularNivelPorHistorico(
  puntosHistorico: number
): NivelFidelidad {
  if (puntosHistorico >= 300) return "accionista";
  if (puntosHistorico >= 100) return "respetable";
  return "principiante";
}

export function etiquetaNivel(nivel: NivelFidelidad): string {
  if (nivel === "accionista") return "Accionista Principal";
  if (nivel === "respetable") return "Cliente Respetable";
  return "Principiante";
}

export function leerSesionSocio(): SesionSocioLocal {
  if (typeof window === "undefined") {
    return { codigoSocio: null, qrToken: null, ultimoNivel: null };
  }
  const rawNivel = window.localStorage.getItem(KEYS.ultimoNivel);
  const ultimoNivel: NivelFidelidad | null =
    rawNivel === "accionista" ||
    rawNivel === "respetable" ||
    rawNivel === "principiante"
      ? rawNivel
      : null;

  return {
    codigoSocio: window.localStorage.getItem(KEYS.codigoSocio),
    qrToken: window.localStorage.getItem(KEYS.qrToken),
    ultimoNivel,
  };
}

export function guardarSesionSocio(params: {
  codigoSocio?: string | number | null;
  qrToken?: string | null;
  ultimoNivel?: NivelFidelidad | null;
}): void {
  if (typeof window === "undefined") return;

  if (params.codigoSocio !== undefined) {
    if (params.codigoSocio) {
      window.localStorage.setItem(KEYS.codigoSocio, String(params.codigoSocio));
    } else {
      window.localStorage.removeItem(KEYS.codigoSocio);
    }
  }

  if (params.qrToken !== undefined) {
    if (params.qrToken) {
      window.localStorage.setItem(KEYS.qrToken, params.qrToken);
    } else {
      window.localStorage.removeItem(KEYS.qrToken);
    }
  }

  if (params.ultimoNivel !== undefined) {
    if (params.ultimoNivel) {
      window.localStorage.setItem(KEYS.ultimoNivel, params.ultimoNivel);
    } else {
      window.localStorage.removeItem(KEYS.ultimoNivel);
    }
  }
}

export function limpiarSesionSocio(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(KEYS.codigoSocio);
  window.localStorage.removeItem(KEYS.qrToken);
  window.localStorage.removeItem(KEYS.ultimoNivel);
}