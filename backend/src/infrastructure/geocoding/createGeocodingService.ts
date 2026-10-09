import type { GeocodingService } from "../../domain/services/GeocodingService.js";
import { NominatimGeocodingService } from "./NominatimGeocodingService.js";

const DEFAULT_BASE_URL = "https://nominatim.openstreetmap.org";
const DEFAULT_USER_AGENT =
  "Mailbox/1.0 (Miranda de Ebro; https://github.com/mailbox)";

export function createGeocodingService(
  baseUrl = process.env.NOMINATIM_BASE_URL ?? DEFAULT_BASE_URL,
  userAgent = process.env.NOMINATIM_USER_AGENT ?? DEFAULT_USER_AGENT,
): GeocodingService {
  return new NominatimGeocodingService(baseUrl, userAgent);
}
