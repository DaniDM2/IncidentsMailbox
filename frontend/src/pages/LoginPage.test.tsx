import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LoginPage } from "./LoginPage";

const login = vi.fn();

vi.mock("../services/auth", () => ({
  login: (...args: unknown[]) => login(...args),
}));

describe("LoginPage", () => {
  beforeEach(() => {
    login.mockReset();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("lists all four roles in the lead copy", () => {
    render(<LoginPage onLoggedIn={vi.fn()} />);

    expect(
      screen.getByText(
        /accede como ciudadano, técnico, jefe técnico o administrador/i,
      ),
    ).toBeInTheDocument();
  });

  it("does not show demo credentials without the flag", () => {
    render(<LoginPage onLoggedIn={vi.fn()} />);

    expect(
      screen.queryByRole("button", { name: /usuarios de prueba/i }),
    ).not.toBeInTheDocument();
  });

  it("shows a collapsible demo credentials panel when the flag is set", async () => {
    vi.stubEnv("VITE_SHOW_DEMO_CREDENTIALS", "true");
    const user = userEvent.setup();

    render(<LoginPage onLoggedIn={vi.fn()} />);

    const toggle = screen.getByRole("button", { name: /usuarios de prueba/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle.querySelector("[data-demo-chevron]")).toBeInTheDocument();
    expect(screen.queryByText("ciudadano@ciudadano.com")).not.toBeInTheDocument();

    await user.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("button", { name: /usar ciudadano/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /usar técnico/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /usar jefe técnico/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /usar administrador/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/ciudadano@ciudadano\.com/),
    ).toBeInTheDocument();
  });

  it("fills email and password when a demo user row is clicked", async () => {
    vi.stubEnv("VITE_SHOW_DEMO_CREDENTIALS", "true");
    const user = userEvent.setup();

    render(<LoginPage onLoggedIn={vi.fn()} />);

    await user.click(
      screen.getByRole("button", { name: /usuarios de prueba/i }),
    );
    await user.click(
      screen.getByRole("button", { name: /usar jefe técnico/i }),
    );

    expect(screen.getByLabelText(/^email$/i)).toHaveValue("jefe@jefe.com");
    expect(screen.getByLabelText(/^contraseña$/i)).toHaveValue("jefe123");
  });
});
