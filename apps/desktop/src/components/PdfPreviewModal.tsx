import { useCallback, useEffect, useRef, useState } from "react";
import { guardarBlobConDialogo, obtenerBlobDocumento } from "../lib/documentosApi";
import { CloseButton } from "./CloseButton";
import { useToast } from "./ToastProvider";

interface PdfPreviewModalProps {
  titulo: string;
  path: string;
  filename: string;
  onClose: () => void;
}

export function PdfPreviewModal({ titulo, path, filename, onClose }: PdfPreviewModalProps) {
  const { notify } = useToast();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await obtenerBlobDocumento(path);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    const url = URL.createObjectURL(res.data);
    setBlob(res.data);
    setBlobUrl((prev) => {
      if (prev !== null) {
        URL.revokeObjectURL(prev);
      }
      return url;
    });
  }, [path]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    return () => {
      if (blobUrl !== null) {
        URL.revokeObjectURL(blobUrl);
      }
    };
  }, [blobUrl]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function handleGuardarComo() {
    if (blob === null) {
      return;
    }
    setSaving(true);
    const outcome = await guardarBlobConDialogo(
      blob,
      filename,
      "application/pdf",
      ".pdf",
      "Documento PDF",
    );
    setSaving(false);
    if (outcome === "guardado") {
      notify(`PDF guardado (${filename}).`, "success");
    }
  }

  function handleImprimir() {
    const win = iframeRef.current?.contentWindow;
    if (win !== null && win !== undefined) {
      win.focus();
      win.print();
    } else {
      notify("No se pudo abrir la impresión directa. Guardá el PDF para imprimirlo.", "warning");
    }
  }

  return (
    <dialog
      open
      aria-modal="true"
      aria-label={titulo}
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-black/40 p-4"
    >
      <div className="anim-pop-in flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-[#d1d5db] bg-white text-[#111827] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d1d5db] px-5 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-[#111827]">{titulo}</h2>
            <p className="truncate text-xs text-[#4b5563]">{filename}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={blobUrl === null}
              onClick={handleImprimir}
              className="btn-tactile rounded-md border border-[#d1d5db] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#f3f4f6] disabled:opacity-40"
            >
              Imprimir
            </button>
            <button
              type="button"
              disabled={blob === null || saving}
              onClick={() => void handleGuardarComo()}
              className="btn-tactile rounded-md bg-[#c5171a] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#a81215] disabled:opacity-40"
            >
              {saving ? "Guardando..." : "Guardar como..."}
            </button>
            <CloseButton onClick={onClose} />
          </div>
        </div>

        <div className="relative flex flex-1 flex-col bg-[#f3f4f6]">
          {loading && (
            <div className="flex flex-1 items-center justify-center text-sm text-[#4b5563]">
              Generando vista previa del PDF...
            </div>
          )}
          {!loading && error !== null && (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
              <p className="text-sm text-[#b91c1c]">{error}</p>
              <button
                type="button"
                onClick={() => void cargar()}
                className="btn-tactile rounded-md border border-[#d1d5db] bg-white px-3.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#f9fafb]"
              >
                Reintentar
              </button>
            </div>
          )}
          {!loading && error === null && blobUrl !== null && (
            <iframe
              ref={iframeRef}
              src={blobUrl}
              title={titulo}
              className="h-full w-full flex-1 border-0"
            />
          )}
        </div>
      </div>
    </dialog>
  );
}
