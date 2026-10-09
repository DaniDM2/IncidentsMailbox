import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AddressAutocomplete } from "./AddressAutocomplete";
import { useState } from "react";

const searchAddresses = vi.fn();

vi.mock("../services/geocode", () => ({
  searchAddresses: (...args: unknown[]) => searchAddresses(...args),
}));

function ControlledAutocomplete({
  initial = "",
  onSelect = vi.fn(),
}: {
  initial?: string;
  onSelect?: (suggestion: {
    label: string;
    latitude: number;
    longitude: number;
  }) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <AddressAutocomplete
      value={value}
      onChange={setValue}
      onSelect={onSelect}
    />
  );
}

describe("AddressAutocomplete", () => {
  beforeEach(() => {
    searchAddresses.mockReset();
  });

  it("does not search until at least 6 characters are typed", async () => {
    const user = userEvent.setup();

    render(<ControlledAutocomplete />);

    await user.type(screen.getByRole("combobox"), "calle");
    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(searchAddresses).not.toHaveBeenCalled();
  });

  it("does not search when value is set programmatically", async () => {
    render(
      <AddressAutocomplete
        value="Calle Mayor 12, Miranda de Ebro"
        onChange={vi.fn()}
        onSelect={vi.fn()}
      />,
    );

    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(searchAddresses).not.toHaveBeenCalled();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("shows suggestions after debounce and selects one", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    searchAddresses.mockResolvedValue([
      {
        label: "Calle Mayor 1, Miranda de Ebro",
        latitude: 42.687,
        longitude: -2.945,
      },
    ]);

    render(<ControlledAutocomplete onSelect={onSelect} />);

    await user.type(screen.getByRole("combobox"), "calle m");

    await waitFor(() => {
      expect(searchAddresses).toHaveBeenCalledWith(
        "calle m",
        expect.any(AbortSignal),
      );
    });

    expect(
      await screen.findByRole("option", {
        name: "Calle Mayor 1, Miranda de Ebro",
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("option", {
        name: "Calle Mayor 1, Miranda de Ebro",
      }),
    );

    expect(onSelect).toHaveBeenCalledWith({
      label: "Calle Mayor 1, Miranda de Ebro",
      latitude: 42.687,
      longitude: -2.945,
    });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("selects the active suggestion with Enter", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    searchAddresses.mockResolvedValue([
      {
        label: "Calle Mayor 1, Miranda de Ebro",
        latitude: 42.687,
        longitude: -2.945,
      },
      {
        label: "Calle Menor 2, Miranda de Ebro",
        latitude: 42.688,
        longitude: -2.946,
      },
    ]);

    render(<ControlledAutocomplete onSelect={onSelect} />);

    await user.type(screen.getByRole("combobox"), "calle m");
    await screen.findByRole("listbox");
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");

    expect(onSelect).toHaveBeenCalledWith({
      label: "Calle Menor 2, Miranda de Ebro",
      latitude: 42.688,
      longitude: -2.946,
    });
  });
});
