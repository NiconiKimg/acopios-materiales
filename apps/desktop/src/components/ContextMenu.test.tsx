import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ContextMenuProvider, useContextMenu } from "./ContextMenu";

function DemoTrigger({ onAction }: { onAction: () => void }) {
  const { openMenu } = useContextMenu();
  return (
    <button
      type="button"
      onContextMenu={(e) =>
        openMenu(e, [
          { id: "primera", label: "Acción principal", onSelect: onAction },
          { id: "segunda", label: "Segunda acción", onSelect: () => {} },
        ])
      }
    >
      Fila de prueba
    </button>
  );
}

describe("ContextMenu", () => {
  it("abre con clic derecho, muestra bloque fijo y ejecuta por teclado", () => {
    const onAction = vi.fn();
    const onFixed = vi.fn();
    render(
      <ContextMenuProvider
        defaultFixedItems={[{ id: "fija", label: "Ir a Inicio", onSelect: onFixed }]}
      >
        <DemoTrigger onAction={onAction} />
      </ContextMenuProvider>,
    );

    fireEvent.contextMenu(screen.getByRole("button", { name: "Fila de prueba" }), {
      clientX: 100,
      clientY: 120,
    });

    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Acción principal" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Ir a Inicio" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Enter" });
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("cierra inmediatamente con tecla Escape", () => {
    render(
      <ContextMenuProvider>
        <DemoTrigger onAction={() => {}} />
      </ContextMenuProvider>,
    );

    fireEvent.contextMenu(screen.getByRole("button", { name: "Fila de prueba" }));
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("abre el menú general con clic derecho en cualquier zona vacía y respeta campos editables", () => {
    render(
      <ContextMenuProvider
        defaultFixedItems={[{ id: "actualizar", label: "Actualizar vista", onSelect: () => {} }]}
      >
        <div>
          <p>Zona vacía</p>
          <input aria-label="Campo editable" />
        </div>
      </ContextMenuProvider>,
    );

    fireEvent.contextMenu(screen.getByText("Zona vacía"));
    expect(screen.getByRole("menuitem", { name: "Actualizar vista" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });

    fireEvent.contextMenu(screen.getByLabelText("Campo editable"));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});
