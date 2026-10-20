/**
 * Real Miranda de Ebro street labels + coords (verified via Nominatim search).
 * All points are inside MIRANDA_BOUNDS. Cluster groups use small offsets along the same street.
 */
export type SeedAddress = {
  label: string;
  latitude: number;
  longitude: number;
};

export const seedAddresses = {
  "plaza-espana": {
    label: "Plaza de España, Miranda de Ebro",
    latitude: 42.6831161,
    longitude: -2.9524492,
  },
  "plaza-espana-1": {
    label: "Plaza de España 1, Miranda de Ebro",
    latitude: 42.68315,
    longitude: -2.9524,
  },
  "plaza-espana-2": {
    label: "Plaza de España 2, Miranda de Ebro",
    latitude: 42.6832,
    longitude: -2.95235,
  },
  "plaza-espana-3": {
    label: "Plaza de España 3, Miranda de Ebro",
    latitude: 42.68325,
    longitude: -2.9523,
  },
  "plaza-espana-4": {
    label: "Plaza de España 4, Miranda de Ebro",
    latitude: 42.6833,
    longitude: -2.95225,
  },
  "plaza-espana-5": {
    label: "Plaza de España 5, Miranda de Ebro",
    latitude: 42.68335,
    longitude: -2.9522,
  },
  "calle-estacion": {
    label: "Calle de la Estación, Miranda de Ebro",
    latitude: 42.6887801,
    longitude: -2.9423691,
  },
  "calle-estacion-2": {
    label: "Calle de la Estación 2, Miranda de Ebro",
    latitude: 42.6887,
    longitude: -2.94245,
  },
  "calle-estacion-4": {
    label: "Calle de la Estación 4, Miranda de Ebro",
    latitude: 42.68865,
    longitude: -2.94255,
  },
  "calle-estacion-6": {
    label: "Calle de la Estación 6, Miranda de Ebro",
    latitude: 42.6886,
    longitude: -2.94265,
  },
  "calle-estacion-8": {
    label: "Calle de la Estación 8, Miranda de Ebro",
    latitude: 42.68855,
    longitude: -2.94275,
  },
  "calle-estacion-10": {
    label: "Calle de la Estación 10, Miranda de Ebro",
    latitude: 42.6859854,
    longitude: -2.9467791,
  },
  "calle-vitoria": {
    label: "Calle Vitoria, Miranda de Ebro",
    latitude: 42.6867371,
    longitude: -2.9498748,
  },
  "calle-vitoria-8": {
    label: "Calle Vitoria 8, Miranda de Ebro",
    latitude: 42.6867,
    longitude: -2.9498,
  },
  "calle-vitoria-10": {
    label: "Calle Vitoria 10, Miranda de Ebro",
    latitude: 42.68672,
    longitude: -2.9497,
  },
  "calle-vitoria-12": {
    label: "Calle Vitoria 12, Miranda de Ebro",
    latitude: 42.68675,
    longitude: -2.9496,
  },
  "calle-vitoria-14": {
    label: "Calle Vitoria 14, Miranda de Ebro",
    latitude: 42.68678,
    longitude: -2.9495,
  },
  "calle-vitoria-16": {
    label: "Calle Vitoria 16, Miranda de Ebro",
    latitude: 42.6868,
    longitude: -2.9494,
  },
  "calle-vitoria-18": {
    label: "Calle Vitoria 18, Miranda de Ebro",
    latitude: 42.68682,
    longitude: -2.9493,
  },
  "plaza-constitucion": {
    label: "Plaza de la Constitución, Miranda de Ebro",
    latitude: 42.6868475,
    longitude: -2.9478067,
  },
  "plaza-prim": {
    label: "Plaza de Prim, Miranda de Ebro",
    latitude: 42.6851348,
    longitude: -2.9485169,
  },
  "calle-cid": {
    label: "Calle del Cid, Miranda de Ebro",
    latitude: 42.6867916,
    longitude: -2.9448922,
  },
  "calle-independencia": {
    label: "Calle Independencia, Miranda de Ebro",
    latitude: 42.6827814,
    longitude: -2.9513794,
  },
  "calle-francisco-cantera": {
    label: "Calle Francisco Cantera, Miranda de Ebro",
    latitude: 42.6839367,
    longitude: -2.9431445,
  },
  "parque-antonio-machado": {
    label: "Parque Antonio Machado, Miranda de Ebro",
    latitude: 42.6872095,
    longitude: -2.9462496,
  },
  "calle-san-nicolas": {
    label: "Calle San Nicolás, Miranda de Ebro",
    latitude: 42.6821286,
    longitude: -2.9484778,
  },
  "calle-arenal": {
    label: "Calle Arenal, Miranda de Ebro",
    latitude: 42.684494,
    longitude: -2.9467761,
  },
  "calle-real-allende": {
    label: "Calle Real Allende, Miranda de Ebro",
    latitude: 42.6844717,
    longitude: -2.9492501,
  },
  "calle-san-juan": {
    label: "Calle San Juan, Miranda de Ebro",
    latitude: 42.6838916,
    longitude: -2.9528272,
  },
  "calle-la-rioja": {
    label: "Calle la Rioja, Miranda de Ebro",
    latitude: 42.6825214,
    longitude: -2.9410227,
  },
  "av-republica-argentina": {
    label: "Avenida República Argentina, Miranda de Ebro",
    latitude: 42.6866241,
    longitude: -2.9388516,
  },
  "av-comuneros": {
    label: "Avenida Comuneros de Castilla, Miranda de Ebro",
    latitude: 42.6868075,
    longitude: -2.9429306,
  },
  "calle-ramon-y-cajal": {
    label: "Calle Ramón y Cajal, Miranda de Ebro",
    latitude: 42.6868035,
    longitude: -2.9441159,
  },
  "calle-bilbao": {
    label: "Calle Bilbao, Miranda de Ebro",
    latitude: 42.6847492,
    longitude: -2.9509855,
  },
  "calle-la-fuente": {
    label: "Calle la Fuente, Miranda de Ebro",
    latitude: 42.6828334,
    longitude: -2.9523674,
  },
} as const satisfies Record<string, SeedAddress>;

export type SeedAddressKey = keyof typeof seedAddresses;

export function resolveSeedAddress(key: SeedAddressKey): SeedAddress {
  return seedAddresses[key];
}
