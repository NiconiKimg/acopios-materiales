import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ToastProvider, useToast } from "./ToastProvider";

function DemoTrigger() {
  const { notify } = useToast();
  return (
    <button type="button" onClick={() => notify("Operación guardada", "success", 3000)}>
      Mostrar
    </button>
  );
}

describe("ToastProvider", () => {
  it("cierra la notificación exactamente cuando finaliza la animación de la barra", () => {
    render(
      <ToastProvider>
        <DemoTrigger />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Mostrar" }));
    expect(screen.getByText("Operación guardada")).toBeInTheDocument();

    const progressBar = document.querySelector(".anim-toast-progress");
    expect(progressBar).not.toBeNull();
    if (progressBar !== null) {
      fireEvent.animationEnd(progressBar);
    }

    expect(screen.queryByText("Operación guardada")).not.toBeInTheDocument();
  });
});
