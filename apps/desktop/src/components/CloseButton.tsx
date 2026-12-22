interface CloseButtonProps {
  onClick: () => void;
  disabled?: boolean;
}

export function CloseButton({ onClick, disabled = false }: CloseButtonProps) {
  return (
    <button
      type="button"
      aria-label="Cerrar"
      disabled={disabled}
      onClick={onClick}
      className="rounded-md p-1 text-[#6b7280] hover:bg-[#f3f4f6] hover:text-[#1f2937] disabled:opacity-50"
    >
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M5 5l10 10M15 5L5 15" />
      </svg>
    </button>
  );
}
