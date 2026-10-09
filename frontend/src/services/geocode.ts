import { apiBase } from "./apiBase";

export type GeocodedAddress = {
  label: string;
  latitude: number;
  longitude: number;
};

async function parseError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;
  return body?.error ?? `Request failed (${response.status})`;
}

export async function reverseGeocode(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<GeocodedAddress | null> {
  const params = new URLSearchParams({
    lat: String(latitude),
    lng: String(longitude),
  });
  const response = await fetch(`${apiBase}/geocode/reverse?${params}`, {
    credentials: "include",
    signal,
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<GeocodedAddress | null>;
}

export async function searchAddresses(
  query: string,
  signal?: AbortSignal,
): Promise<GeocodedAddress[]> {
  const params = new URLSearchParams({ q: query });
  const response = await fetch(`${apiBase}/geocode/search?${params}`, {
    credentials: "include",
    signal,
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<GeocodedAddress[]>;
}
