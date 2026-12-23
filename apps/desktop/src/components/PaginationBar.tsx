export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

const STORAGE_PREFIX = "pedemonte.ui.page_size.";

export function getSavedPageSize(key: string, fallback = 20): number {
  try {
    const raw = globalThis.localStorage?.getItem(`${STORAGE_PREFIX}${key}`);
    if (raw === null || raw === undefined) {
      return fallback;
    }
    const parsed = Number(raw);
    if ((PAGE_SIZE_OPTIONS as ReadonlyArray<number>).includes(parsed)) {
      return parsed;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function savePageSize(key: string, size: number): void {
  try {
    globalThis.localStorage?.setItem(`${STORAGE_PREFIX}${key}`, String(size));
  } catch {
    // Sin almacenamiento local disponible se mantiene el valor en memoria.
  }
}

interface PaginationBarProps {
  total: number;
  itemLabelSingular: string;
  itemLabelPlural: string;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export function PaginationBar({
  total,
  itemLabelSingular,
  itemLabelPlural,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#d1d5db] px-6 py-2.5 text-xs text-[#374151]">
      <div className="flex flex-wrap items-center gap-4">
        <span className="tabular-nums">
          {total} {total === 1 ? itemLabelSingular : itemLabelPlural}
        </span>
        <label className="flex items-center gap-1.5 text-[#4b5563]">
          Mostrar
          <select
            aria-label="Registros por página"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="rounded border border-[#d1d5db] bg-[#f9fafb] px-2 py-0.5 text-xs font-medium text-[#111827]"
          >
            {PAGE_SIZE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="rounded border border-[#d1d5db] px-2.5 py-1 text-[#111827] hover:bg-[#f3f4f6] disabled:opacity-40"
        >
          Anterior
        </button>
        <span className="tabular-nums">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded border border-[#d1d5db] px-2.5 py-1 text-[#111827] hover:bg-[#f3f4f6] disabled:opacity-40"
        >
          Siguiente
        </button>
      </div>
    </div>
  );
}
