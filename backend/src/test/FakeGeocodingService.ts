import type {
  GeocodedAddress,
  GeocodingService,
} from "../domain/services/GeocodingService.js";

export class FakeGeocodingService implements GeocodingService {
  reverseResult: GeocodedAddress | null = null;
  searchResults: GeocodedAddress[] = [];
  reverseError: Error | null = null;
  searchError: Error | null = null;
  lastReverse: { latitude: number; longitude: number } | null = null;
  lastSearch: { query: string; limit: number } | null = null;

  async reverse(
    latitude: number,
    longitude: number,
  ): Promise<GeocodedAddress | null> {
    this.lastReverse = { latitude, longitude };
    if (this.reverseError) {
      throw this.reverseError;
    }
    return this.reverseResult;
  }

  async search(query: string, limit: number): Promise<GeocodedAddress[]> {
    this.lastSearch = { query, limit };
    if (this.searchError) {
      throw this.searchError;
    }
    return this.searchResults.slice(0, limit);
  }
}
