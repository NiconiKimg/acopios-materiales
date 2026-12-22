import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getMostrarAnimacionInicio, setMostrarAnimacionInicio } from "../lib/preferences";
import { StartupSplash } from "./StartupSplash";

describe("StartupSplash", () => {
  it("renderiza el isologo y permite saltear con clic o tecla Escape", () => {
    const onFinish = vi.fn();
    render(<StartupSplash ready={false} onFinish={onFinish} />);

    expect(screen.getByLabelText("Isologo Pedemonte Materiales")).toBeInTheDocument();
    expect(screen.getByText("Conectando con el servidor local...")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("saltea al hacer clic sobre la animación", () => {
    const onFinish = vi.fn();
    render(<StartupSplash ready onFinish={onFinish} />);

    fireEvent.click(screen.getByRole("status"));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("persiste la preferencia de mostrar u ocultar la animación de inicio", () => {
    setMostrarAnimacionInicio(false);
    expect(getMostrarAnimacionInicio()).toBe(false);
    setMostrarAnimacionInicio(true);
    expect(getMostrarAnimacionInicio()).toBe(true);
  });
});
