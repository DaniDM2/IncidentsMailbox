import {
  PrismaClient,
  Role,
  IncidentStatus,
  IncidentPriority,
  IncidentCommentKind,
} from "@prisma/client";
import bcrypt from "bcrypt";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  resolveSeedAddress,
  type SeedAddressKey,
} from "./seedAddresses.js";

const prismaDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(prismaDir, "../../.env") });
dotenv.config({ path: path.join(prismaDir, "../.env") });

const prisma = new PrismaClient();

const CITIZEN_PASSWORD = "ciudadano123";

const users = [
  {
    email: "ciudadano@ciudadano.com",
    password: CITIZEN_PASSWORD,
    name: "Ciudadano Demo",
    role: Role.CITIZEN,
  },
  {
    email: "maria.garcia@ciudadano.com",
    password: CITIZEN_PASSWORD,
    name: "María García López",
    role: Role.CITIZEN,
  },
  {
    email: "juan.perez@ciudadano.com",
    password: CITIZEN_PASSWORD,
    name: "Juan Pérez Ruiz",
    role: Role.CITIZEN,
  },
  {
    email: "ana.martinez@ciudadano.com",
    password: CITIZEN_PASSWORD,
    name: "Ana Martínez Soto",
    role: Role.CITIZEN,
  },
  {
    email: "carlos.lopez@ciudadano.com",
    password: CITIZEN_PASSWORD,
    name: "Carlos López Díez",
    role: Role.CITIZEN,
  },
  {
    email: "lucia.fernandez@ciudadano.com",
    password: CITIZEN_PASSWORD,
    name: "Lucía Fernández Vega",
    role: Role.CITIZEN,
  },
  {
    email: "tecnico@tecnico.com",
    password: "tecnico123",
    name: "Técnico Demo",
    role: Role.TECHNICIAN,
  },
  {
    email: "jefe@jefe.com",
    password: "jefe123",
    name: "Jefe Técnico Demo",
    role: Role.TECH_LEAD,
  },
  {
    email: "admin@admin.com",
    password: "admin123",
    name: "Admin Demo",
    role: Role.ADMIN,
  },
] as const;

const categories = [
  { id: "seed-cat-lighting", slug: "lighting", name: "Alumbrado público" },
  { id: "seed-cat-waste", slug: "waste", name: "Residuos y limpieza" },
  { id: "seed-cat-roads", slug: "roads", name: "Vías públicas" },
  { id: "seed-cat-parks", slug: "parks", name: "Parques y jardines" },
  { id: "seed-cat-water", slug: "water", name: "Agua y saneamiento" },
  { id: "seed-cat-other", slug: "other", name: "Otros" },
] as const;

type CategorySlug = (typeof categories)[number]["slug"];

type CitizenEmail =
  | "ciudadano@ciudadano.com"
  | "maria.garcia@ciudadano.com"
  | "juan.perez@ciudadano.com"
  | "ana.martinez@ciudadano.com"
  | "carlos.lopez@ciudadano.com"
  | "lucia.fernandez@ciudadano.com";

type SeedIncidentBase = {
  id: string;
  title: string;
  description: string;
  reporterEmail: CitizenEmail;
  priority: IncidentPriority;
  status?: IncidentStatus;
  assignee?: "technician";
  createdAt?: Date;
};

type SeedIncidentWithAddress = SeedIncidentBase & {
  addressKey: SeedAddressKey;
  latitude?: undefined;
  longitude?: undefined;
};

type SeedIncidentNoCoords = SeedIncidentBase & {
  address: string;
  addressKey?: undefined;
  latitude: null;
  longitude: null;
};

type SeedIncidentRow = SeedIncidentWithAddress | SeedIncidentNoCoords;

type ClassifiedIncident = SeedIncidentWithAddress & {
  categorySlug: CategorySlug;
};

const workflowIncidents: Array<
  (SeedIncidentWithAddress | SeedIncidentNoCoords) & {
    categorySlug: CategorySlug | null;
  }
> = [
  {
    id: "seed-incident-open",
    title: "Farola parpadeando junto al Ayuntamiento",
    description:
      "La farola de la esquina de Calle la Fuente parpadea toda la noche y molesta a los vecinos del portal.",
    addressKey: "calle-la-fuente",
    reporterEmail: "maria.garcia@ciudadano.com",
    priority: IncidentPriority.HIGH,
    status: IncidentStatus.OPEN,
    categorySlug: "lighting",
    createdAt: new Date("2026-09-28T18:30:00.000Z"),
  },
  {
    id: "seed-incident-assigned",
    title: "Contenedor de cartón desbordado",
    description:
      "El contenedor azul de Calle Arenal no cierra y hay cajas esparcidas por la acera desde el lunes.",
    addressKey: "calle-arenal",
    reporterEmail: "juan.perez@ciudadano.com",
    priority: IncidentPriority.MEDIUM,
    status: IncidentStatus.IN_PROGRESS,
    assignee: "technician",
    categorySlug: "waste",
    createdAt: new Date("2026-09-25T10:15:00.000Z"),
  },
  {
    id: "seed-incident-resolved",
    title: "Fuga en boca de riego del parque",
    description:
      "Había una fuga continua junto a los bancos del Parque Antonio Machado. El técnico ya la cerró.",
    addressKey: "parque-antonio-machado",
    reporterEmail: "ana.martinez@ciudadano.com",
    priority: IncidentPriority.MEDIUM,
    status: IncidentStatus.RESOLVED,
    assignee: "technician",
    categorySlug: "water",
    createdAt: new Date("2026-09-10T09:00:00.000Z"),
  },
  {
    id: "seed-incident-closed",
    title: "Grafiti en fachada municipal",
    description:
      "Pintada en la fachada próxima a Plaza de Prim. Ya se limpió y se cierra el parte.",
    addressKey: "plaza-prim",
    reporterEmail: "carlos.lopez@ciudadano.com",
    priority: IncidentPriority.LOW,
    status: IncidentStatus.CLOSED,
    categorySlug: "other",
    createdAt: new Date("2026-08-20T14:00:00.000Z"),
  },
  {
    id: "seed-incident-no-coords",
    title: "Ruido nocturno en portal",
    description:
      "Varios vecinos oímos golpes fuertes de madrugada en un portal del centro, pero no sabemos precisar la dirección exacta.",
    address: "Zona centro, Miranda de Ebro",
    latitude: null,
    longitude: null,
    reporterEmail: "lucia.fernandez@ciudadano.com",
    priority: IncidentPriority.LOW,
    status: IncidentStatus.OPEN,
    categorySlug: null,
    createdAt: new Date("2026-10-01T23:40:00.000Z"),
  },
];

const unclassifiedIncidents: SeedIncidentRow[] = [
  {
    id: "seed-incident-unclassified-01",
    title: "Farola apagada en Plaza de España",
    description:
      "Desde hace unos días la farola del lado norte de la plaza no enciende. Por la noche esa esquina queda muy oscura.",
    addressKey: "plaza-espana",
    reporterEmail: "maria.garcia@ciudadano.com",
    priority: IncidentPriority.HIGH,
    status: IncidentStatus.IN_PROGRESS,
    assignee: "technician",
    createdAt: new Date("2026-09-22T21:10:00.000Z"),
  },
  {
    id: "seed-incident-unclassified-02",
    title: "Bache profundo en Calle del Cid",
    description:
      "Hay un socavón bastante grande en la calzada. Los coches tienen que esquivarlo y ayer casi pilla a una bici.",
    addressKey: "calle-cid",
    reporterEmail: "juan.perez@ciudadano.com",
    priority: IncidentPriority.HIGH,
    status: IncidentStatus.IN_PROGRESS,
    assignee: "technician",
    createdAt: new Date("2026-09-23T08:45:00.000Z"),
  },
  {
    id: "seed-incident-unclassified-03",
    title: "Contenedor con la tapa rota",
    description:
      "En Calle de la Estación el contenedor de orgánica tiene la tapa desencajada y los residuos se caen al suelo.",
    addressKey: "calle-estacion",
    reporterEmail: "ana.martinez@ciudadano.com",
    priority: IncidentPriority.MEDIUM,
    status: IncidentStatus.IN_PROGRESS,
    assignee: "technician",
    createdAt: new Date("2026-09-24T11:20:00.000Z"),
  },
  {
    id: "seed-incident-unclassified-04",
    title: "Acera levantada por raíces",
    description:
      "En Calle Independencia varias losas están levantadas. Es fácil tropezar, sobre todo de noche.",
    addressKey: "calle-independencia",
    reporterEmail: "carlos.lopez@ciudadano.com",
    priority: IncidentPriority.MEDIUM,
    createdAt: new Date("2026-09-26T16:00:00.000Z"),
  },
  {
    id: "seed-incident-unclassified-05",
    title: "Semáforo peatonal que no cambia",
    description:
      "El semáforo de Calle San Juan se queda en rojo para peatones mucho rato. La gente acaba cruzando en rojo.",
    addressKey: "calle-san-juan",
    reporterEmail: "lucia.fernandez@ciudadano.com",
    priority: IncidentPriority.HIGH,
    createdAt: new Date("2026-09-27T07:30:00.000Z"),
  },
  {
    id: "seed-incident-unclassified-06",
    title: "Fuga de agua en la calzada",
    description:
      "Sale agua de una tapa de alcantarilla en Calle Ramón y Cajal desde ayer por la tarde. La calzada está mojada.",
    addressKey: "calle-ramon-y-cajal",
    reporterEmail: "ciudadano@ciudadano.com",
    priority: IncidentPriority.CRITICAL,
    createdAt: new Date("2026-09-29T15:50:00.000Z"),
  },
  {
    id: "seed-incident-unclassified-07",
    title: "Banco del parque deteriorado",
    description:
      "Uno de los bancos del Parque Antonio Machado tiene la tabla rota y astillas. No se puede sentar nadie con seguridad.",
    addressKey: "parque-antonio-machado",
    reporterEmail: "maria.garcia@ciudadano.com",
    priority: IncidentPriority.LOW,
    createdAt: new Date("2026-09-30T12:00:00.000Z"),
  },
  {
    id: "seed-incident-unclassified-08",
    title: "Papelera desbordada junto a los bancos",
    description:
      "La papelera de Plaza de Prim está llena y hay bolsas alrededor. Empieza a oler mal con el calor.",
    addressKey: "plaza-prim",
    reporterEmail: "juan.perez@ciudadano.com",
    priority: IncidentPriority.MEDIUM,
    createdAt: new Date("2026-10-01T09:15:00.000Z"),
  },
  {
    id: "seed-incident-unclassified-09",
    title: "Rama caída bloqueando la acera",
    description:
      "Tras el viento de anoche ha caído una rama grande en Calle Real Allende y hay que rodear por la calzada.",
    addressKey: "calle-real-allende",
    reporterEmail: "ana.martinez@ciudadano.com",
    priority: IncidentPriority.HIGH,
    createdAt: new Date("2026-10-02T07:05:00.000Z"),
  },
  {
    id: "seed-incident-unclassified-10",
    title: "Pintada en fachada de edificio",
    description:
      "Han pintado un grafiti grande en una fachada de Calle Bilbao, muy visible desde la plaza.",
    addressKey: "calle-bilbao",
    reporterEmail: "carlos.lopez@ciudadano.com",
    priority: IncidentPriority.LOW,
    createdAt: new Date("2026-10-03T19:40:00.000Z"),
  },
  {
    id: "seed-incident-unclassified-11",
    title: "Charco permanente en la cuneta",
    description:
      "En Calle la Rioja el agua de lluvia no desagua y se forma un charco que obliga a pisar barro.",
    addressKey: "calle-la-rioja",
    reporterEmail: "lucia.fernandez@ciudadano.com",
    priority: IncidentPriority.MEDIUM,
    createdAt: new Date("2026-10-04T08:20:00.000Z"),
  },
  {
    id: "seed-incident-unclassified-12",
    title: "Alcantarilla sin tapa",
    description:
      "En Avenida República Argentina falta la tapa de una alcantarilla. Es un peligro claro para peatones y coches.",
    addressKey: "av-republica-argentina",
    reporterEmail: "ciudadano@ciudadano.com",
    priority: IncidentPriority.CRITICAL,
    createdAt: new Date("2026-10-05T06:55:00.000Z"),
  },
];

const clusterDemoIncidents: ClassifiedIncident[] = [
  {
    id: "seed-cluster-pothole-01",
    title: "Bache profundo en Calle Vitoria",
    description:
      "Hay un bache grande en el carril derecho que obliga a zigzaguear. Varios vecinos lo hemos reportado ya.",
    addressKey: "calle-vitoria-8",
    reporterEmail: "maria.garcia@ciudadano.com",
    priority: IncidentPriority.HIGH,
    categorySlug: "roads",
    createdAt: new Date("2026-09-01T08:00:00.000Z"),
  },
  {
    id: "seed-cluster-pothole-02",
    title: "Otro bache en Calle Vitoria",
    description:
      "Bache junto al número 10; varios coches han tocado el bajo del vehículo al pasar.",
    addressKey: "calle-vitoria-10",
    reporterEmail: "juan.perez@ciudadano.com",
    priority: IncidentPriority.HIGH,
    categorySlug: "roads",
    createdAt: new Date("2026-09-01T11:30:00.000Z"),
  },
  {
    id: "seed-cluster-pothole-03",
    title: "Bache peligroso Calle Vitoria",
    description:
      "El asfalto se ha hundido y hay un socavón de unos 30 cm de profundidad cerca del 12.",
    addressKey: "calle-vitoria-12",
    reporterEmail: "ana.martinez@ciudadano.com",
    priority: IncidentPriority.CRITICAL,
    categorySlug: "roads",
    createdAt: new Date("2026-09-02T09:15:00.000Z"),
  },
  {
    id: "seed-cluster-pothole-04",
    title: "Socavón en la calzada de Calle Vitoria",
    description:
      "Tras las lluvias ha aparecido un bache que afecta a peatones y coches frente al 14.",
    addressKey: "calle-vitoria-14",
    reporterEmail: "carlos.lopez@ciudadano.com",
    priority: IncidentPriority.HIGH,
    categorySlug: "roads",
    createdAt: new Date("2026-09-02T16:40:00.000Z"),
  },
  {
    id: "seed-cluster-pothole-05",
    title: "Bache repetido en Calle Vitoria",
    description:
      "Misma zona que otros vecinos: bache sin reparar frente al portal 16.",
    addressKey: "calle-vitoria-16",
    reporterEmail: "lucia.fernandez@ciudadano.com",
    priority: IncidentPriority.MEDIUM,
    categorySlug: "roads",
    createdAt: new Date("2026-09-03T10:05:00.000Z"),
  },
  {
    id: "seed-cluster-pothole-06",
    title: "Hundimiento del pavimento Calle Vitoria",
    description:
      "El pavimento está hundido junto al 18 y genera vibraciones al pasar los coches.",
    addressKey: "calle-vitoria-18",
    reporterEmail: "ciudadano@ciudadano.com",
    priority: IncidentPriority.HIGH,
    categorySlug: "roads",
    createdAt: new Date("2026-09-04T07:50:00.000Z"),
  },
  {
    id: "seed-cluster-light-01",
    title: "Farola apagada en Plaza de España",
    description:
      "La farola del extremo norte no enciende por la noche. Zona poco segura.",
    addressKey: "plaza-espana-1",
    reporterEmail: "maria.garcia@ciudadano.com",
    priority: IncidentPriority.MEDIUM,
    categorySlug: "lighting",
    createdAt: new Date("2026-09-02T20:00:00.000Z"),
  },
  {
    id: "seed-cluster-light-02",
    title: "Sin luz en Plaza de España",
    description:
      "Varias farolas de la plaza están apagadas desde el lunes. Casi no se ve al cruzar.",
    addressKey: "plaza-espana-2",
    reporterEmail: "juan.perez@ciudadano.com",
    priority: IncidentPriority.HIGH,
    categorySlug: "lighting",
    createdAt: new Date("2026-09-03T21:10:00.000Z"),
  },
  {
    id: "seed-cluster-light-03",
    title: "Alumbrado fallando Plaza de España",
    description:
      "El tramo central de la plaza queda a oscuras a partir de las 22:00.",
    addressKey: "plaza-espana-3",
    reporterEmail: "ana.martinez@ciudadano.com",
    priority: IncidentPriority.HIGH,
    categorySlug: "lighting",
    createdAt: new Date("2026-09-04T19:30:00.000Z"),
  },
  {
    id: "seed-cluster-light-04",
    title: "Farola fundida Plaza de España",
    description:
      "Farola junto a los bancos sin bombilla; la zona queda muy oscura.",
    addressKey: "plaza-espana-4",
    reporterEmail: "carlos.lopez@ciudadano.com",
    priority: IncidentPriority.MEDIUM,
    categorySlug: "lighting",
    createdAt: new Date("2026-09-05T22:00:00.000Z"),
  },
  {
    id: "seed-cluster-light-05",
    title: "Oscuridad en Plaza de España",
    description:
      "Reporto de nuevo que el alumbrado público de la plaza no funciona bien.",
    addressKey: "plaza-espana-5",
    reporterEmail: "lucia.fernandez@ciudadano.com",
    priority: IncidentPriority.MEDIUM,
    categorySlug: "lighting",
    createdAt: new Date("2026-09-06T20:45:00.000Z"),
  },
  {
    id: "seed-cluster-waste-01",
    title: "Contenedor desbordado en Calle de la Estación",
    description:
      "El contenedor de orgánica está lleno y hay bolsas en el suelo desde el fin de semana.",
    addressKey: "calle-estacion-2",
    reporterEmail: "maria.garcia@ciudadano.com",
    priority: IncidentPriority.MEDIUM,
    categorySlug: "waste",
    status: IncidentStatus.IN_PROGRESS,
    assignee: "technician",
    createdAt: new Date("2026-09-03T08:20:00.000Z"),
  },
  {
    id: "seed-cluster-waste-02",
    title: "Basura alrededor del contenedor",
    description:
      "Residuos amontonados junto a los contenedores de Calle de la Estación.",
    addressKey: "calle-estacion-4",
    reporterEmail: "juan.perez@ciudadano.com",
    priority: IncidentPriority.MEDIUM,
    categorySlug: "waste",
    createdAt: new Date("2026-09-03T12:00:00.000Z"),
  },
  {
    id: "seed-cluster-waste-03",
    title: "Contenedores sin vaciar en la Estación",
    description:
      "Llevan varios días sin recoger y huelen mal. Misma zona del paseo hacia la estación.",
    addressKey: "calle-estacion-6",
    reporterEmail: "ana.martinez@ciudadano.com",
    priority: IncidentPriority.HIGH,
    categorySlug: "waste",
    createdAt: new Date("2026-09-04T09:00:00.000Z"),
  },
  {
    id: "seed-cluster-waste-04",
    title: "Desbordamiento de reciclaje Estación",
    description:
      "El contenedor amarillo no cierra y el cartón se esparce por la acera.",
    addressKey: "calle-estacion-8",
    reporterEmail: "carlos.lopez@ciudadano.com",
    priority: IncidentPriority.MEDIUM,
    categorySlug: "waste",
    createdAt: new Date("2026-09-05T14:15:00.000Z"),
  },
  {
    id: "seed-cluster-waste-05",
    title: "Acumulación de residuos Calle Estación",
    description:
      "Misma zona: vecinos reportamos que no pasan a vaciar los contenedores.",
    addressKey: "calle-estacion-10",
    reporterEmail: "lucia.fernandez@ciudadano.com",
    priority: IncidentPriority.HIGH,
    categorySlug: "waste",
    createdAt: new Date("2026-09-06T11:00:00.000Z"),
  },
];

const mapVarietyIncidents: ClassifiedIncident[] = [
  {
    id: "seed-incident-park-01",
    title: "Seto sin podar que tapa la visibilidad",
    description:
      "El seto del Parque Antonio Machado tapa el paso de peatones y casi no se ve al salir al paseo.",
    addressKey: "parque-antonio-machado",
    reporterEmail: "ana.martinez@ciudadano.com",
    priority: IncidentPriority.MEDIUM,
    categorySlug: "parks",
    createdAt: new Date("2026-09-18T10:00:00.000Z"),
  },
  {
    id: "seed-incident-water-01",
    title: "Tapa de alcantarilla suelta",
    description:
      "En Avenida Comuneros de Castilla la tapa baila al pasar los coches y hace mucho ruido.",
    addressKey: "av-comuneros",
    reporterEmail: "juan.perez@ciudadano.com",
    priority: IncidentPriority.HIGH,
    categorySlug: "water",
    createdAt: new Date("2026-09-19T13:25:00.000Z"),
  },
  {
    id: "seed-incident-other-01",
    title: "Señal de tráfico torcida",
    description:
      "La señal de stop en Calle San Nicolás está torcida tras un golpe y cuesta leerla.",
    addressKey: "calle-san-nicolas",
    reporterEmail: "carlos.lopez@ciudadano.com",
    priority: IncidentPriority.LOW,
    categorySlug: "other",
    createdAt: new Date("2026-09-21T17:10:00.000Z"),
  },
  {
    id: "seed-incident-roads-01",
    title: "Marcas viales borrosas en el cruce",
    description:
      "En Plaza de la Constitución el paso de peatones está muy desgastado y apenas se ve.",
    addressKey: "plaza-constitucion",
    reporterEmail: "lucia.fernandez@ciudadano.com",
    priority: IncidentPriority.MEDIUM,
    categorySlug: "roads",
    createdAt: new Date("2026-09-20T08:40:00.000Z"),
  },
];

const seedComments = [
  {
    id: "seed-comment-assigned-1",
    incidentId: "seed-incident-assigned",
    authorEmail: "tecnico@tecnico.com",
    body: "He pasado esta mañana: confirmo el desbordamiento. Pido vaciado urgente para mañana.",
  },
  {
    id: "seed-comment-unclassified-01",
    incidentId: "seed-incident-unclassified-01",
    authorEmail: "tecnico@tecnico.com",
    body: "Revisada la farola; parece el balasto. Dejo el parte abierto hasta material.",
  },
  {
    id: "seed-comment-cluster-waste-01",
    incidentId: "seed-cluster-waste-01",
    authorEmail: "jefe@jefe.com",
    body: "Hay varios avisos en la misma calle. Conviene agruparlos cuando se lance el reagrupado.",
  },
] as const;

function locationFields(incident: SeedIncidentRow | ClassifiedIncident) {
  if ("addressKey" in incident && incident.addressKey) {
    const address = resolveSeedAddress(incident.addressKey);
    return {
      address: address.label,
      latitude: address.latitude,
      longitude: address.longitude,
    };
  }
  return {
    address: incident.address,
    latitude: incident.latitude,
    longitude: incident.longitude,
  };
}

async function upsertIncident(input: {
  incident: SeedIncidentRow | ClassifiedIncident | (typeof workflowIncidents)[number];
  categoryId: string | null;
  reporterId: string;
  assigneeId: string | null;
}) {
  const { incident, categoryId, reporterId, assigneeId } = input;
  const location = locationFields(incident);
  const status = incident.status ?? IncidentStatus.OPEN;
  const data = {
    title: incident.title,
    description: incident.description,
    ...location,
    status,
    priority: incident.priority,
    categoryId,
    reporterId,
    assigneeId,
    ...(incident.createdAt ? { createdAt: incident.createdAt } : {}),
  };

  await prisma.incident.upsert({
    where: { id: incident.id },
    update: data,
    create: {
      id: incident.id,
      ...data,
    },
  });
}

async function main() {
  const seededUsers: Record<string, string> = {};

  for (const user of users) {
    const passwordHash = await bcrypt.hash(user.password, 10);
    const row = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        passwordHash,
        name: user.name,
        role: user.role,
      },
      create: {
        email: user.email,
        passwordHash,
        name: user.name,
        role: user.role,
      },
    });
    seededUsers[user.email] = row.id;
  }

  const seededCategories: Record<string, string> = {};

  for (const category of categories) {
    const row = await prisma.incidentCategory.upsert({
      where: { slug: category.slug },
      update: { name: category.name },
      create: {
        id: category.id,
        slug: category.slug,
        name: category.name,
      },
    });
    seededCategories[category.slug] = row.id;
  }

  const technicianId = seededUsers["tecnico@tecnico.com"];

  const allSeedIncidentIds = [
    ...workflowIncidents,
    ...unclassifiedIncidents,
    ...clusterDemoIncidents,
    ...mapVarietyIncidents,
  ].map((incident) => incident.id);

  await prisma.incidentComment.deleteMany({
    where: { id: { startsWith: "seed-" } },
  });
  await prisma.incidentClusterMember.deleteMany({
    where: { incidentId: { startsWith: "seed-" } },
  });
  await prisma.incidentAttachment.deleteMany({
    where: { incidentId: { startsWith: "seed-" } },
  });
  await prisma.incident.deleteMany({
    where: {
      id: { startsWith: "seed-" },
      NOT: { id: { in: allSeedIncidentIds } },
    },
  });

  for (const incident of workflowIncidents) {
    await upsertIncident({
      incident,
      categoryId: incident.categorySlug
        ? seededCategories[incident.categorySlug]
        : null,
      reporterId: seededUsers[incident.reporterEmail],
      assigneeId: incident.assignee === "technician" ? technicianId : null,
    });
  }

  for (const incident of unclassifiedIncidents) {
    await upsertIncident({
      incident,
      categoryId: null,
      reporterId: seededUsers[incident.reporterEmail],
      assigneeId: incident.assignee === "technician" ? technicianId : null,
    });
  }

  for (const incident of [...clusterDemoIncidents, ...mapVarietyIncidents]) {
    await upsertIncident({
      incident,
      categoryId: seededCategories[incident.categorySlug],
      reporterId: seededUsers[incident.reporterEmail],
      assigneeId: incident.assignee === "technician" ? technicianId : null,
    });
  }

  for (const comment of seedComments) {
    await prisma.incidentComment.upsert({
      where: { id: comment.id },
      update: {
        incidentId: comment.incidentId,
        authorId: seededUsers[comment.authorEmail],
        body: comment.body,
        kind: IncidentCommentKind.GENERAL,
      },
      create: {
        id: comment.id,
        incidentId: comment.incidentId,
        authorId: seededUsers[comment.authorEmail],
        body: comment.body,
        kind: IncidentCommentKind.GENERAL,
      },
    });
  }

  console.log(
    [
      "Seed OK — demo Miranda de Ebro",
      "",
      "Prueba manual sugerida:",
      "  1. Login admin@admin.com / admin123",
      "  2. Incidencias → clasificar las ~12 sin categoría (Clasificar con IA)",
      "  3. Reagrupar con IA → bait: 6 baches (Calle Vitoria), 5 farolas (Plaza de España), 5 residuos (Calle de la Estación)",
      "  4. Ciudadanos: *@ciudadano.com / ciudadano123 · Técnico: tecnico@tecnico.com / tecnico123",
      "",
      "No se crean clusters: listos para la demo de reagrupado.",
    ].join("\n"),
  );
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
