import { afterEach, describe, expect, it, vi } from "vitest";
import { ServiceUnavailableError } from "../../domain/errors.js";
import { NominatimGeocodingService } from "./NominatimGeocodingService.js";

const BASE = "https://nominatim.test";
const USER_AGENT = "MailboxTest/1.0 (test@example.com)";

describe("NominatimGeocodingService", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function stubFetch(impl: typeof fetch) {
    vi.stubGlobal("fetch", impl);
  }

  it("reverse returns a readable label inside Miranda", async () => {
    stubFetch(
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          lat: "42.687",
          lon: "-2.945",
          address: {
            road: "Calle Mayor",
            house_number: "12",
            city: "Miranda de Ebro",
          },
        }),
      }),
    );

    const service = new NominatimGeocodingService(BASE, USER_AGENT);
    const result = await service.reverse(42.687, -2.945);

    expect(result).toEqual({
      label: "Calle Mayor 12, Miranda de Ebro",
      latitude: 42.687,
      longitude: -2.945,
    });

    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    const url = String(fetchMock.mock.calls[0]?.[0]);
    expect(url).toContain("/reverse?");
    expect(url).toContain("lat=42.687");
    expect(url).toContain("lon=-2.945");
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      headers: { "User-Agent": USER_AGENT },
    });
  });

  it("reverse returns null when coordinates are outside Miranda", async () => {
    const fetchMock = vi.fn();
    stubFetch(fetchMock);

    const service = new NominatimGeocodingService(BASE, USER_AGENT);
    const result = await service.reverse(40.4168, -3.7038);

    expect(result).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reverse returns null when Nominatim has no useful address", async () => {
    stubFetch(
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          lat: "42.687",
          lon: "-2.945",
          address: {},
        }),
      }),
    );

    const service = new NominatimGeocodingService(BASE, USER_AGENT);
    expect(await service.reverse(42.687, -2.945)).toBeNull();
  });

  it("search returns bounded results limited to Miranda", async () => {
    stubFetch(
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            lat: "42.687",
            lon: "-2.945",
            address: {
              road: "Calle Mayor",
              house_number: "1",
              town: "Miranda de Ebro",
            },
          },
          {
            lat: "40.4",
            lon: "-3.7",
            address: {
              road: "Gran Via",
              city: "Madrid",
            },
          },
        ],
      }),
    );

    const service = new NominatimGeocodingService(BASE, USER_AGENT);
    const results = await service.search("calle mayor", 8);

    expect(results).toEqual([
      {
        label: "Calle Mayor 1, Miranda de Ebro",
        latitude: 42.687,
        longitude: -2.945,
      },
    ]);

    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    const url = String(fetchMock.mock.calls[0]?.[0]);
    expect(url).toContain("/search?");
    expect(url).toContain("q=calle+mayor");
    expect(url).toContain("bounded=1");
    expect(url).toContain("countrycodes=es");
    expect(url).toContain("viewbox=");
  });

  it("search deduplicates results with the same label", async () => {
    stubFetch(
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            lat: "42.687",
            lon: "-2.945",
            address: {
              road: "Calle Ciudad de Toledo",
              town: "Miranda de Ebro",
            },
          },
          {
            lat: "42.688",
            lon: "-2.946",
            address: {
              road: "Calle Ciudad de Toledo",
              town: "Miranda de Ebro",
            },
          },
          {
            lat: "42.689",
            lon: "-2.947",
            address: {
              road: "Calle Mayor",
              house_number: "1",
              town: "Miranda de Ebro",
            },
          },
        ],
      }),
    );

    const service = new NominatimGeocodingService(BASE, USER_AGENT);
    const results = await service.search("calle toledo", 8);

    expect(results).toEqual([
      {
        label: "Calle Ciudad de Toledo, Miranda de Ebro",
        latitude: 42.687,
        longitude: -2.945,
      },
      {
        label: "Calle Mayor 1, Miranda de Ebro",
        latitude: 42.689,
        longitude: -2.947,
      },
    ]);
  });

  it("throws ServiceUnavailableError when Nominatim fails", async () => {
    stubFetch(
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
      }),
    );

    const service = new NominatimGeocodingService(BASE, USER_AGENT);
    await expect(service.reverse(42.687, -2.945)).rejects.toBeInstanceOf(
      ServiceUnavailableError,
    );
  });

  it("throws ServiceUnavailableError on network error", async () => {
    stubFetch(vi.fn().mockRejectedValue(new Error("network down")));

    const service = new NominatimGeocodingService(BASE, USER_AGENT);
    await expect(service.search("plaza", 5)).rejects.toBeInstanceOf(
      ServiceUnavailableError,
    );
  });
});
