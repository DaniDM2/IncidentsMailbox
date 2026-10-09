export type GeocodedAddress = {
  label: string;
  latitude: number;
  longitude: number;
};

export interface GeocodingService {
  reverse(
    latitude: number,
    longitude: number,
  ): Promise<GeocodedAddress | null>;
  search(query: string, limit: number): Promise<GeocodedAddress[]>;
}
