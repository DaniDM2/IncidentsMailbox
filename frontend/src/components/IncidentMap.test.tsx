import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { IncidentMap } from "./IncidentMap";

vi.mock("react-leaflet", () => {
  return {
    MapContainer: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="map-container">{children}</div>
    ),
    TileLayer: () => null,
    Marker: ({
      children,
      position,
    }: {
      children?: React.ReactNode;
      position: [number, number];
    }) => (
      <div data-testid="map-marker" data-position={position.join(",")}>
        {children}
      </div>
    ),
    Popup: ({ children }: { children: React.ReactNode }) => (
      <div>{children}</div>
    ),
    useMap: () => ({
      invalidateSize: vi.fn(),
    }),
    useMapEvents: (handlers: {
      click?: (e: { latlng: { lat: number; lng: number } }) => void;
    }) => {
      if (handlers.click) {
        (globalThis as { __mapClick?: typeof handlers.click }).__mapClick =
          handlers.click;
      }
      return null;
    },
  };
});

vi.mock("leaflet", () => ({
  default: {
    icon: vi.fn(() => ({})),
    Marker: { prototype: { options: {} } },
  },
}));

vi.mock("leaflet/dist/leaflet.css", () => ({}));
vi.mock("leaflet/dist/images/marker-icon-2x.png", () => ({ default: "icon-2x.png" }));
vi.mock("leaflet/dist/images/marker-icon.png", () => ({ default: "icon.png" }));
vi.mock("leaflet/dist/images/marker-shadow.png", () => ({ default: "shadow.png" }));

describe("IncidentMap", () => {
  it("renders markers in view mode", () => {
    render(
      <MemoryRouter>
        <IncidentMap
          mode="view"
          markers={[
            {
              id: "i1",
              title: "Farola rota",
              latitude: 42.687,
              longitude: -2.945,
            },
          ]}
        />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("incident-map")).toBeInTheDocument();
    expect(screen.getByTestId("map-marker")).toHaveAttribute(
      "data-position",
      "42.687,-2.945",
    );
    expect(screen.getByRole("link", { name: "Farola rota" })).toHaveAttribute(
      "href",
      "/incidents/i1",
    );
  });

  it("navigates to incident detail from a marker", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route
            path="/"
            element={
              <IncidentMap
                mode="view"
                markers={[
                  {
                    id: "i1",
                    title: "Farola rota",
                    latitude: 42.687,
                    longitude: -2.945,
                  },
                ]}
              />
            }
          />
          <Route
            path="/incidents/:id"
            element={<div data-testid="incident-detail">Detalle</div>}
          />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("link", { name: "Farola rota" }));

    expect(await screen.findByTestId("incident-detail")).toBeInTheDocument();
  });

  it("calls onPick when the map is clicked in pick mode", async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();

    render(
      <IncidentMap
        mode="pick"
        selected={null}
        onPick={onPick}
      />,
    );

    const click = (globalThis as { __mapClick?: (e: { latlng: { lat: number; lng: number } }) => void }).__mapClick;
    expect(click).toBeTypeOf("function");
    click?.({ latlng: { lat: 42.688, lng: -2.946 } });

    expect(onPick).toHaveBeenCalledWith(42.688, -2.946);
    // keep userEvent imported usage stable for future DOM assertions
    await user.click(screen.getByTestId("incident-map"));
  });

  it("shows selected marker in pick mode", () => {
    render(
      <IncidentMap
        mode="pick"
        selected={{ latitude: 42.687, longitude: -2.945 }}
        onPick={vi.fn()}
      />,
    );

    expect(screen.getByTestId("map-marker")).toHaveAttribute(
      "data-position",
      "42.687,-2.945",
    );
  });
});
