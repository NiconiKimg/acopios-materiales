export interface FeatureFlags {
  panelAlertasInicio: boolean;
  graficoHistorialPrecios: boolean;
  confirmarDescarteCarga: boolean;
  autocompletarTitularEntrega: boolean;
}

const DEFAULT_FLAGS: FeatureFlags = {
  panelAlertasInicio: true,
  graficoHistorialPrecios: true,
  confirmarDescarteCarga: true,
  autocompletarTitularEntrega: true,
};

const STORAGE_KEY = "pedemonte.ui.feature_flags";

export function getFeatureFlags(): FeatureFlags {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (raw === null || raw === undefined) {
      return { ...DEFAULT_FLAGS };
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return { ...DEFAULT_FLAGS };
    }
    const record = parsed as Record<string, unknown>;
    return {
      panelAlertasInicio:
        typeof record.panelAlertasInicio === "boolean"
          ? record.panelAlertasInicio
          : DEFAULT_FLAGS.panelAlertasInicio,
      graficoHistorialPrecios:
        typeof record.graficoHistorialPrecios === "boolean"
          ? record.graficoHistorialPrecios
          : DEFAULT_FLAGS.graficoHistorialPrecios,
      confirmarDescarteCarga:
        typeof record.confirmarDescarteCarga === "boolean"
          ? record.confirmarDescarteCarga
          : DEFAULT_FLAGS.confirmarDescarteCarga,
      autocompletarTitularEntrega:
        typeof record.autocompletarTitularEntrega === "boolean"
          ? record.autocompletarTitularEntrega
          : DEFAULT_FLAGS.autocompletarTitularEntrega,
    };
  } catch {
    return { ...DEFAULT_FLAGS };
  }
}

export function setFeatureFlag<K extends keyof FeatureFlags>(key: K, value: FeatureFlags[K]): void {
  try {
    const current = getFeatureFlags();
    current[key] = value;
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Sin almacenamiento local disponible se mantienen los valores por defecto.
  }
}
