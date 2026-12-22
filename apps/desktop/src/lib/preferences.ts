const KEY_ANIMACION_INICIO = "pedemonte.ui.mostrar_animacion_inicio";

export function getMostrarAnimacionInicio(): boolean {
  try {
    const raw = globalThis.localStorage?.getItem(KEY_ANIMACION_INICIO);
    if (raw === null || raw === undefined) {
      return true;
    }
    return raw !== "false";
  } catch {
    return true;
  }
}

export function setMostrarAnimacionInicio(mostrar: boolean): void {
  try {
    globalThis.localStorage?.setItem(KEY_ANIMACION_INICIO, mostrar ? "true" : "false");
  } catch {
    // Si el almacenamiento local no está disponible, se ignora sin bloquear el flujo.
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof globalThis.matchMedia !== "function") {
    return false;
  }
  return globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
