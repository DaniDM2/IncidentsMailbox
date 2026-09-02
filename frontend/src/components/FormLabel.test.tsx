import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FormLabel } from "./FormLabel";

describe("FormLabel", () => {
  it("shows an asterisk for required fields", () => {
    render(
      <FormLabel label="Nombre" required>
        <input required />
      </FormLabel>,
    );

    expect(screen.getByText("*")).toBeInTheDocument();
    expect(screen.getByLabelText(/nombre/i)).toBeInTheDocument();
  });

  it("does not show an asterisk for optional fields", () => {
    render(
      <FormLabel label="Latitud (opcional)">
        <input />
      </FormLabel>,
    );

    expect(screen.queryByText("*")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Latitud (opcional)")).toBeInTheDocument();
  });
});
