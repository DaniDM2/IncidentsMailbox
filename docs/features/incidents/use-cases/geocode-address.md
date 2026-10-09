# Geocode address

## Goal
An authenticated user resolves a map click to a street label (reverse) or gets address suggestions while typing (search), limited to Miranda de Ebro, when creating an incident.

## Flow

```mermaid
sequenceDiagram
  participant Client
  participant GeocodeController
  participant GeocodingService
  participant Nominatim

  Client->>GeocodeController: GET /geocode/reverse?lat=&lng=
  GeocodeController->>GeocodingService: reverse(lat, lng)
  GeocodingService->>Nominatim: reverse
  Nominatim-->>GeocodingService: address parts
  GeocodingService-->>GeocodeController: GeocodedAddress or null
  GeocodeController-->>Client: 200 JSON

  Client->>GeocodeController: GET /geocode/search?q=
  GeocodeController->>GeocodingService: search(q, limit)
  GeocodingService->>Nominatim: search viewbox Miranda
  Nominatim-->>GeocodingService: results
  GeocodingService-->>GeocodeController: GeocodedAddress[]
  GeocodeController-->>Client: 200 JSON
```

## Ports & adapters
- **Driving:** `GeocodeController`
- **Domain:** `GeocodingService` port, `MIRANDA_BOUNDS`
- **Driven:** `NominatimGeocodingService`

## Errors
- `401` missing or invalid auth cookie
- `400` invalid/missing `lat`/`lng`, or `q` shorter than 6 characters
- `503` Nominatim unavailable or network failure
