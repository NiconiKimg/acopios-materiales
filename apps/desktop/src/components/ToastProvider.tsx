import type { CSSProperties, ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../lib/preferences";

export type ToastKind = "success" | "error" | "warning" | "info";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
  durationMs: number;
}

interface ToastContextValue {
  notify: (message: string, kind?: ToastKind, durationMs?: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const KIND_STYLES: Record<ToastKind, { border: string; bar: string; label: string }> = {
  success: { border: "border-l-[#16a34a]", bar: "bg-[#16a34a]", label: "Listo" },
  error: { border: "border-l-[#dc2626]", bar: "bg-[#dc2626]", label: "Error" },
  warning: { border: "border-l-[#ea580c]", bar: "bg-[#ea580c]", label: "Atención" },
  info: { border: "border-l-[#1f2937]", bar: "bg-[#1f2937]", label: "Aviso" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((message: string, kind: ToastKind = "success", durationMs = 3800) => {
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    setToasts((prev) => [...prev.slice(-3), { id, kind, message, durationMs }]);
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-5 bottom-5 z-40 flex w-full max-w-sm flex-col gap-2"
      >
        {toasts.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastCard({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const style = KIND_STYLES[toast.kind];
  const reducedMotion = prefersReducedMotion();

  useEffect(() => {
    if (!reducedMotion || paused) {
      return;
    }
    const timer = window.setTimeout(() => onDismiss(toast.id), toast.durationMs);
    return () => window.clearTimeout(timer);
  }, [reducedMotion, paused, toast.id, toast.durationMs, onDismiss]);

  const progressStyle = { "--toast-duration": `${toast.durationMs}ms` } as CSSProperties;

  return (
    <output
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`anim-toast-in pointer-events-auto relative block overflow-hidden rounded-md border border-[#d1d5db] border-l-4 ${style.border} bg-white px-4 py-3 shadow-sm`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4b5563]">
            {style.label}
          </p>
          <p className="mt-0.5 text-sm text-[#111827]">{toast.message}</p>
        </div>
        <button
          type="button"
          aria-label="Cerrar notificación"
          onClick={() => onDismiss(toast.id)}
          className="rounded p-0.5 text-[#4b5563] hover:bg-[#f3f4f6] hover:text-[#111827]"
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
      </div>
      <div className="mt-2 h-0.5 w-full overflow-hidden bg-[#f3f4f6]">
        <div
          onAnimationEnd={() => onDismiss(toast.id)}
          className={`anim-toast-progress h-full ${style.bar} ${paused ? "anim-toast-paused" : ""}`}
          style={progressStyle}
        />
      </div>
    </output>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (ctx === null) {
    return {
      notify: () => {},
    };
  }
  return ctx;
}
