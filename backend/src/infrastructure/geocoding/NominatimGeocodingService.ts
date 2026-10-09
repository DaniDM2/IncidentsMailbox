import {
  MIRANDA_BOUNDS,
  isWithinMirandaBounds,
} from "../../domain/mirandaBounds.js";
import { ServiceUnavailableError } from "../../domain/errors.js";
import type {
  GeocodedAddress,
  GeocodingService,
} from "../../domain/services/GeocodingService.js";

type NominatimAddress = {
  road?: string;
  pedestrian?: string;
  path?: string;
  house_number?: string;
  city?: string;
  town?: string;
  municipality?: string;
  village?: string;
};

type NominatimResult = {
  lat?: string;
  lon?: string;
  display_name?: string;
  address?: NominatimAddress;
};

export class NominatimGeocodingService implements GeocodingService {
  constructor(
    private readonly baseUrl: string,
    private readonly userAgent: string,
  ) {}

  async reverse(
    latitude: number,
    longitude: number,
  ): Promise<GeocodedAddress | null> {
    if (!isWithinMirandaBounds(latitude, longitude)) {
      return null;
    }

    const url = new URL(`${this.baseUrl.replace(/\/$/, "")}/reverse`);
    url.searchParams.set("lat", String(latitude));
    url.searchParams.set("lon", String(longitude));
    url.searchParams.set("format", "json");
    url.searchParams.set("addressdetails", "1");

    const data = await this.fetchJson<NominatimResult>(url);
    return this.toGeocodedAddress(data);
  }

  async search(query: string, limit: number): Promise<GeocodedAddress[]> {
    const fetchLimit = Math.min(Math.max(limit * 2, limit), 16);
    const url = new URL(`${this.baseUrl.replace(/\/$/, "")}/search`);
    url.searchParams.set("q", query);
    url.searchParams.set("format", "json");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("countrycodes", "es");
    url.searchParams.set("bounded", "1");
    url.searchParams.set("limit", String(fetchLimit));
    url.searchParams.set(
      "viewbox",
      [
        MIRANDA_BOUNDS.west,
        MIRANDA_BOUNDS.north,
        MIRANDA_BOUNDS.east,
        MIRANDA_BOUNDS.south,
      ].join(","),
    );

    const data = await this.fetchJson<NominatimResult[]>(url);
    if (!Array.isArray(data)) {
      return [];
    }

    const results: GeocodedAddress[] = [];
    const seenLabels = new Set<string>();
    for (const item of data) {
      const mapped = this.toGeocodedAddress(item);
      if (!mapped) {
        continue;
      }
      const key = normalizeLabelKey(mapped.label);
      if (seenLabels.has(key)) {
        continue;
      }
      seenLabels.add(key);
      results.push(mapped);
      if (results.length >= limit) {
        break;
      }
    }
    return results;
  }

  private toGeocodedAddress(data: NominatimResult): GeocodedAddress | null {
    const latitude = Number(data.lat);
    const longitude = Number(data.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return null;
    }
    if (!isWithinMirandaBounds(latitude, longitude)) {
      return null;
    }

    const label = formatAddressLabel(data.address, data.display_name);
    if (!label) {
      return null;
    }

    return { label, latitude, longitude };
  }

  private async fetchJson<T>(url: URL): Promise<T> {
    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          Accept: "application/json",
          "User-Agent": this.userAgent,
        },
      });
    } catch {
      throw new ServiceUnavailableError("Geocoding service is unavailable");
    }

    if (!response.ok) {
      throw new ServiceUnavailableError("Geocoding service is unavailable");
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new ServiceUnavailableError("Geocoding service is unavailable");
    }
  }
}

function normalizeLabelKey(label: string): string {
  return label.trim().toLowerCase();
}

function formatAddressLabel(
  address: NominatimAddress | undefined,
  displayName: string | undefined,
): string | null {
  if (!address) {
    return displayName?.trim() || null;
  }

  const street =
    address.road?.trim() ||
    address.pedestrian?.trim() ||
    address.path?.trim() ||
    "";
  const number = address.house_number?.trim() || "";
  const city =
    address.city?.trim() ||
    address.town?.trim() ||
    address.municipality?.trim() ||
    address.village?.trim() ||
    "Miranda de Ebro";

  if (!street) {
    return displayName?.trim() || null;
  }

  const streetPart = number ? `${street} ${number}` : street;
  return `${streetPart}, ${city}`;
}
