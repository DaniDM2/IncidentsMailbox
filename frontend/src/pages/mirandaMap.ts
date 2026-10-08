export const MIRANDA_CENTER: [number, number] = [42.687, -2.945];

export const MIRANDA_BOUNDS: [[number, number], [number, number]] = [
  [42.66, -2.99],
  [42.71, -2.9],
];

export function isWithinMirandaBounds(
  latitude: number,
  longitude: number,
): boolean {
  const [[south, west], [north, east]] = MIRANDA_BOUNDS;
  return (
    latitude >= south &&
    latitude <= north &&
    longitude >= west &&
    longitude <= east
  );
}
