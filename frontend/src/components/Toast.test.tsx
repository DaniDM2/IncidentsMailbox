import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider, useToast } from "./Toast";

function ToastTrigger({ message }: { message: string }) {
  const { showSuccess } = useToast();
  return (
    <button type="button" onClick={() => showSuccess(message)}>
      Mostrar
    </button>
  );
}

describe("Toast", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows a success message", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <ToastTrigger message="Usuario creado correctamente" />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Mostrar" }));

    expect(
      screen.getByRole("status", { name: "Usuario creado correctamente" }),
    ).toBeInTheDocument();
  });

  it("auto-dismisses after the default duration", () => {
    vi.useFakeTimers();

    render(
      <ToastProvider>
        <ToastTrigger message="Incidencia creada correctamente" />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Mostrar" }));
    expect(
      screen.getByRole("status", { name: "Incidencia creada correctamente" }),
    ).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(4000);
    });

    expect(
      screen.queryByRole("status", { name: "Incidencia creada correctamente" }),
    ).not.toBeInTheDocument();
  });

  it("can be dismissed manually", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <ToastTrigger message="Usuario eliminado correctamente" />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Mostrar" }));
    await user.click(
      screen.getByRole("button", { name: "Cerrar notificación" }),
    );

    expect(
      screen.queryByRole("status", { name: "Usuario eliminado correctamente" }),
    ).not.toBeInTheDocument();
  });
});
