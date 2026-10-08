export const MIRANDA_BOUNDS = {
  south: 42.66,
  north: 42.71,
  west: -2.99,
  east: -2.9,
} as const;

export function isWithinMirandaBounds(
  latitude: number,
  longitude: number,
): boolean {
  return (
    latitude >= MIRANDA_BOUNDS.south &&
    latitude <= MIRANDA_BOUNDS.north &&
    longitude >= MIRANDA_BOUNDS.west &&
    longitude <= MIRANDA_BOUNDS.east
  );
}
