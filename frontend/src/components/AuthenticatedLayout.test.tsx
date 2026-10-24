import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthenticatedLayout } from "./AuthenticatedLayout";
import { demoUsers } from "../test/users";

vi.mock("../services/notifications", () => ({
  listNotifications: vi.fn().mockResolvedValue([]),
}));

vi.mock("../services/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../services/auth")>();
  return {
    ...actual,
    logout: vi.fn(),
  };
});

describe("AuthenticatedLayout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not add a fixed top padding spacer under the sticky header", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route
            element={
              <AuthenticatedLayout
                user={demoUsers.citizen}
                onLoggedOut={vi.fn()}
              />
            }
          >
            <Route
              path="/"
              element={<main>Hola, Ciudadano Demo</main>}
            />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Hola, Ciudadano Demo")).toBeInTheDocument();
    expect(container.querySelector(".pt-20")).not.toBeInTheDocument();
  });
});
