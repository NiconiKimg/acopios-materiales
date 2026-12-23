import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PaginationBar, getSavedPageSize, savePageSize } from "./PaginationBar";

afterEach(() => {
  globalThis.localStorage?.clear();
});

describe("PaginationBar", () => {
  it("renderiza el total, selector de tamaño y límites de navegación", () => {
    const onPageChange = vi.fn();
    const onPageSizeChange = vi.fn();

    render(
      <PaginationBar
        total={45}
        itemLabelSingular="cliente"
        itemLabelPlural="clientes"
        page={1}
        pageSize={20}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
      />,
    );

    expect(screen.getByText("45 clientes")).toBeInTheDocument();
    expect(screen.getByText("1 / 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(onPageChange).toHaveBeenCalledWith(2);

    fireEvent.change(screen.getByLabelText("Registros por página"), { target: { value: "50" } });
    expect(onPageSizeChange).toHaveBeenCalledWith(50);
  });

  it("persiste y recupera tamaños válidos desde localStorage", () => {
    expect(getSavedPageSize("clientes", 20)).toBe(20);
    savePageSize("clientes", 50);
    expect(getSavedPageSize("clientes", 20)).toBe(50);

    globalThis.localStorage?.setItem("pedemonte.ui.page_size.clientes", "999");
    expect(getSavedPageSize("clientes", 20)).toBe(20);
  });
});
