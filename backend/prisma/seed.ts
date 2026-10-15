import { PrismaClient, Role, IncidentStatus, IncidentPriority } from "@prisma/client";
import bcrypt from "bcrypt";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const prismaDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(prismaDir, "../../.env") });
dotenv.config({ path: path.join(prismaDir, "../.env") });

const prisma = new PrismaClient();

const users = [
  {
    email: "ciudadano@ciudadano.com",
    password: "ciudadano123",
    name: "Ciudadano Demo",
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

const unclassifiedMirandaIncidents = [
  {
    id: "seed-incident-miranda-01",
    title: "Farola apagada en la plaza",
    description:
      "La farola del centro de la plaza no enciende desde hace una semana.",
    address: "Plaza de la Picota, Miranda de Ebro",
    latitude: 42.6872,
    longitude: -2.9491,
  },
  {
    id: "seed-incident-miranda-02",
    title: "Bache en la calzada",
    description:
      "Hay un bache profundo que dificulta el paso de vehículos y peatones.",
    address: "Calle Duques de Nájera 15, Miranda de Ebro",
    latitude: 42.6868,
    longitude: -2.9475,
  },
  {
    id: "seed-incident-miranda-03",
    title: "Contenedor roto",
    description:
      "La tapa del contenedor está rota y los residuos se caen al suelo.",
    address: "Paseo de la Estación 8, Miranda de Ebro",
    latitude: 42.6845,
    longitude: -2.9432,
  },
  {
    id: "seed-incident-miranda-04",
    title: "Acera levantada",
    description:
      "Varias losas de la acera están levantadas y suponen un riesgo de caída.",
    address: "Avenida de Logroño 42, Miranda de Ebro",
    latitude: 42.6889,
    longitude: -2.9388,
  },
  {
    id: "seed-incident-miranda-05",
    title: "Graffiti en fachada",
    description:
      "Han pintado grafitis en la fachada de un edificio municipal.",
    address: "Calle San Vicente 3, Miranda de Ebro",
    latitude: 42.6856,
    longitude: -2.9502,
  },
  {
    id: "seed-incident-miranda-06",
    title: "Fuga de agua en la calle",
    description:
      "Se observa agua saliendo de una tapa de alcantarilla desde ayer.",
    address: "Calle Santa Isabel 27, Miranda de Ebro",
    latitude: 42.6875,
    longitude: -2.951,
  },
  {
    id: "seed-incident-miranda-07",
    title: "Semáforo averiado",
    description:
      "El semáforo peatonal no cambia de color y obliga a cruzar con precaución.",
    address: "Calle Obispo Nieto 12, Miranda de Ebro",
    latitude: 42.6862,
    longitude: -2.9488,
  },
  {
    id: "seed-incident-miranda-08",
    title: "Rama caída en la vía",
    description:
      "Una rama grande ha caído sobre la acera y bloquea parcialmente el paso.",
    address: "Calle Ronda 45, Miranda de Ebro",
    latitude: 42.6891,
    longitude: -2.952,
  },
  {
    id: "seed-incident-miranda-09",
    title: "Banco del parque deteriorado",
    description:
      "Un banco del parque tiene la tabla rota y no se puede utilizar con seguridad.",
    address: "Parque de La Picota, Miranda de Ebro",
    latitude: 42.688,
    longitude: -2.9495,
  },
  {
    id: "seed-incident-miranda-10",
    title: "Papelera desbordada",
    description:
      "La papelera está llena y los residuos se acumulan alrededor.",
    address: "Calle Isaac Peral 6, Miranda de Ebro",
    latitude: 42.685,
    longitude: -2.9455,
  },
] as const;

/** Groups of ≥5 similar OPEN incidents for testing AI clustering. */
const clusterDemoIncidents = [
  {
    id: "seed-cluster-pothole-01",
    title: "Bache profundo en Calle Mayor",
    description:
      "Hay un bache grande en el carril derecho que obliga a zigzaguear.",
    address: "Calle Mayor 10, Miranda de Ebro",
    latitude: 42.6865,
    longitude: -2.947,
    createdAt: new Date("2026-09-01T08:00:00.000Z"),
    categorySlug: "roads" as const,
    priority: IncidentPriority.HIGH,
  },
  {
    id: "seed-cluster-pothole-02",
    title: "Otro bache en Calle Mayor",
    description:
      "Bache junto al número 12; varios coches han tocado el bajo del vehículo.",
    address: "Calle Mayor 12, Miranda de Ebro",
    latitude: 42.6866,
    longitude: -2.9471,
    createdAt: new Date("2026-09-01T11:30:00.000Z"),
    categorySlug: "roads" as const,
    priority: IncidentPriority.HIGH,
  },
  {
    id: "seed-cluster-pothole-03",
    title: "Bache peligroso Calle Mayor",
    description:
      "El asfalto se ha hundido y hay un socavón de unos 30 cm de profundidad.",
    address: "Calle Mayor 14, Miranda de Ebro",
    latitude: 42.6867,
    longitude: -2.9472,
    createdAt: new Date("2026-09-02T09:15:00.000Z"),
    categorySlug: "roads" as const,
    priority: IncidentPriority.CRITICAL,
  },
  {
    id: "seed-cluster-pothole-04",
    title: "Socavón en la calzada de Calle Mayor",
    description:
      "Tras las lluvias ha aparecido un bache que afecta a peatones y coches.",
    address: "Calle Mayor 16, Miranda de Ebro",
    latitude: 42.6868,
    longitude: -2.9473,
    createdAt: new Date("2026-09-02T16:40:00.000Z"),
    categorySlug: "roads" as const,
    priority: IncidentPriority.HIGH,
  },
  {
    id: "seed-cluster-pothole-05",
    title: "Bache repetido en Calle Mayor",
    description:
      "Misma zona que otros vecinos: bache sin reparar frente al bar.",
    address: "Calle Mayor 18, Miranda de Ebro",
    latitude: 42.6869,
    longitude: -2.9474,
    createdAt: new Date("2026-09-03T10:05:00.000Z"),
    categorySlug: "roads" as const,
    priority: IncidentPriority.MEDIUM,
  },
  {
    id: "seed-cluster-pothole-06",
    title: "Hundimiento del pavimento Calle Mayor",
    description:
      "El pavimento está hundido y genera vibraciones al pasar.",
    address: "Calle Mayor 20, Miranda de Ebro",
    latitude: 42.687,
    longitude: -2.9475,
    createdAt: new Date("2026-09-04T07:50:00.000Z"),
    categorySlug: "roads" as const,
    priority: IncidentPriority.HIGH,
  },
  {
    id: "seed-cluster-light-01",
    title: "Farola apagada en Plaza de España",
    description:
      "La farola del extremo norte no enciende por la noche.",
    address: "Plaza de España 1, Miranda de Ebro",
    latitude: 42.6878,
    longitude: -2.948,
    createdAt: new Date("2026-09-02T20:00:00.000Z"),
    categorySlug: "lighting" as const,
    priority: IncidentPriority.MEDIUM,
  },
  {
    id: "seed-cluster-light-02",
    title: "Sin luz en Plaza de España",
    description:
      "Varias farolas de la plaza están apagadas desde el lunes.",
    address: "Plaza de España 2, Miranda de Ebro",
    latitude: 42.6879,
    longitude: -2.9481,
    createdAt: new Date("2026-09-03T21:10:00.000Z"),
    categorySlug: "lighting" as const,
    priority: IncidentPriority.HIGH,
  },
  {
    id: "seed-cluster-light-03",
    title: "Alumbrado fallando Plaza de España",
    description:
      "El tramo central de la plaza queda a oscuras a partir de las 22:00.",
    address: "Plaza de España 3, Miranda de Ebro",
    latitude: 42.688,
    longitude: -2.9482,
    createdAt: new Date("2026-09-04T19:30:00.000Z"),
    categorySlug: "lighting" as const,
    priority: IncidentPriority.HIGH,
  },
  {
    id: "seed-cluster-light-04",
    title: "Farola fundida Plaza de España",
    description:
      "Farola junto a los bancos sin bombilla; zona poco segura.",
    address: "Plaza de España 4, Miranda de Ebro",
    latitude: 42.6881,
    longitude: -2.9483,
    createdAt: new Date("2026-09-05T22:00:00.000Z"),
    categorySlug: "lighting" as const,
    priority: IncidentPriority.MEDIUM,
  },
  {
    id: "seed-cluster-light-05",
    title: "Oscuridad en Plaza de España",
    description:
      "Reporto de nuevo que el alumbrado público de la plaza no funciona.",
    address: "Plaza de España 5, Miranda de Ebro",
    latitude: 42.6882,
    longitude: -2.9484,
    createdAt: new Date("2026-09-06T20:45:00.000Z"),
    categorySlug: "lighting" as const,
    priority: IncidentPriority.MEDIUM,
  },
  {
    id: "seed-cluster-waste-01",
    title: "Contenedor desbordado en Paseo de la Estación",
    description:
      "El contenedor de orgánica está lleno y hay bolsas en el suelo.",
    address: "Paseo de la Estación 2, Miranda de Ebro",
    latitude: 42.6844,
    longitude: -2.943,
    createdAt: new Date("2026-09-03T08:20:00.000Z"),
    categorySlug: "waste" as const,
    priority: IncidentPriority.MEDIUM,
    status: IncidentStatus.IN_PROGRESS,
  },
  {
    id: "seed-cluster-waste-02",
    title: "Basura alrededor del contenedor",
    description:
      "Residuos amontonados junto a los contenedores del paseo.",
    address: "Paseo de la Estación 4, Miranda de Ebro",
    latitude: 42.6845,
    longitude: -2.9431,
    createdAt: new Date("2026-09-03T12:00:00.000Z"),
    categorySlug: "waste" as const,
    priority: IncidentPriority.MEDIUM,
  },
  {
    id: "seed-cluster-waste-03",
    title: "Contenedores sin vaciar en la Estación",
    description:
      "Llevan varios días sin recoger y huelen mal.",
    address: "Paseo de la Estación 6, Miranda de Ebro",
    latitude: 42.6846,
    longitude: -2.9432,
    createdAt: new Date("2026-09-04T09:00:00.000Z"),
    categorySlug: "waste" as const,
    priority: IncidentPriority.HIGH,
  },
  {
    id: "seed-cluster-waste-04",
    title: "Desbordamiento de reciclaje Estación",
    description:
      "El contenedor amarillo no cierra y el cartón se esparce.",
    address: "Paseo de la Estación 8, Miranda de Ebro",
    latitude: 42.6847,
    longitude: -2.9433,
    createdAt: new Date("2026-09-05T14:15:00.000Z"),
    categorySlug: "waste" as const,
    priority: IncidentPriority.MEDIUM,
  },
  {
    id: "seed-cluster-waste-05",
    title: "Acumulación de residuos Paseo Estación",
    description:
      "Misma zona: vecinos reportamos que no pasan a vaciar los contenedores.",
    address: "Paseo de la Estación 10, Miranda de Ebro",
    latitude: 42.6848,
    longitude: -2.9434,
    createdAt: new Date("2026-09-06T11:00:00.000Z"),
    categorySlug: "waste" as const,
    priority: IncidentPriority.HIGH,
  },
] as const;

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

  const citizenId = seededUsers["ciudadano@ciudadano.com"];
  const technicianId = seededUsers["tecnico@tecnico.com"];
  const lightingCategoryId = seededCategories["lighting"];
  const wasteCategoryId = seededCategories["waste"];

  await prisma.incident.upsert({
    where: { id: "seed-incident-open" },
    update: {
      title: "Farola apagada",
      description: "La farola de la plaza lleva varios días sin funcionar.",
      address: "Plaza de España 1, Miranda de Ebro",
      latitude: 42.687,
      longitude: -2.945,
      status: IncidentStatus.OPEN,
      priority: IncidentPriority.HIGH,
      categoryId: lightingCategoryId,
      reporterId: citizenId,
      assigneeId: null,
    },
    create: {
      id: "seed-incident-open",
      title: "Farola apagada",
      description: "La farola de la plaza lleva varios días sin funcionar.",
      address: "Plaza de España 1, Miranda de Ebro",
      latitude: 42.687,
      longitude: -2.945,
      status: IncidentStatus.OPEN,
      priority: IncidentPriority.HIGH,
      categoryId: lightingCategoryId,
      reporterId: citizenId,
      assigneeId: null,
    },
  });

  await prisma.incident.upsert({
    where: { id: "seed-incident-assigned" },
    update: {
      title: "Contenedor desbordado",
      description: "El contenedor de reciclaje está lleno y derrama residuos.",
      address: "Calle del Sol 12, Miranda de Ebro",
      latitude: 42.6855,
      longitude: -2.948,
      status: IncidentStatus.IN_PROGRESS,
      priority: IncidentPriority.MEDIUM,
      categoryId: wasteCategoryId,
      reporterId: citizenId,
      assigneeId: technicianId,
    },
    create: {
      id: "seed-incident-assigned",
      title: "Contenedor desbordado",
      description: "El contenedor de reciclaje está lleno y derrama residuos.",
      address: "Calle del Sol 12, Miranda de Ebro",
      latitude: 42.6855,
      longitude: -2.948,
      status: IncidentStatus.IN_PROGRESS,
      priority: IncidentPriority.MEDIUM,
      categoryId: wasteCategoryId,
      reporterId: citizenId,
      assigneeId: technicianId,
    },
  });

  await prisma.incident.upsert({
    where: { id: "seed-incident-no-coords" },
    update: {
      title: "Ruido nocturno en portal",
      description: "Vecinos reportan ruido excesivo sin ubicación exacta.",
      address: "Calle sin localizar, Miranda de Ebro",
      latitude: null,
      longitude: null,
      status: IncidentStatus.OPEN,
      priority: IncidentPriority.LOW,
      categoryId: null,
      reporterId: citizenId,
      assigneeId: null,
    },
    create: {
      id: "seed-incident-no-coords",
      title: "Ruido nocturno en portal",
      description: "Vecinos reportan ruido excesivo sin ubicación exacta.",
      address: "Calle sin localizar, Miranda de Ebro",
      latitude: null,
      longitude: null,
      status: IncidentStatus.OPEN,
      priority: IncidentPriority.LOW,
      categoryId: null,
      reporterId: citizenId,
      assigneeId: null,
    },
  });

  const technicianAssignedIds = new Set([
    "seed-incident-miranda-01",
    "seed-incident-miranda-02",
    "seed-incident-miranda-03",
  ]);

  for (const incident of unclassifiedMirandaIncidents) {
    const assigneeId = technicianAssignedIds.has(incident.id)
      ? technicianId
      : null;
    const status = assigneeId
      ? IncidentStatus.IN_PROGRESS
      : IncidentStatus.OPEN;

    await prisma.incident.upsert({
      where: { id: incident.id },
      update: {
        title: incident.title,
        description: incident.description,
        address: incident.address,
        latitude: incident.latitude,
        longitude: incident.longitude,
        status,
        priority: IncidentPriority.MEDIUM,
        categoryId: null,
        reporterId: citizenId,
        assigneeId,
      },
      create: {
        id: incident.id,
        title: incident.title,
        description: incident.description,
        address: incident.address,
        latitude: incident.latitude,
        longitude: incident.longitude,
        status,
        priority: IncidentPriority.MEDIUM,
        categoryId: null,
        reporterId: citizenId,
        assigneeId,
      },
    });
  }

  for (const incident of clusterDemoIncidents) {
    const categoryId = seededCategories[incident.categorySlug];
    const status =
      "status" in incident && incident.status
        ? incident.status
        : IncidentStatus.OPEN;

    await prisma.incident.upsert({
      where: { id: incident.id },
      update: {
        title: incident.title,
        description: incident.description,
        address: incident.address,
        latitude: incident.latitude,
        longitude: incident.longitude,
        status,
        priority: incident.priority,
        categoryId,
        reporterId: citizenId,
        assigneeId: null,
        createdAt: incident.createdAt,
      },
      create: {
        id: incident.id,
        title: incident.title,
        description: incident.description,
        address: incident.address,
        latitude: incident.latitude,
        longitude: incident.longitude,
        status,
        priority: incident.priority,
        categoryId,
        reporterId: citizenId,
        assigneeId: null,
        createdAt: incident.createdAt,
      },
    });
  }

  console.log(
    [
      "Seed OK.",
      "Clusters demo: 6 baches (Calle Mayor), 5 farolas (Plaza de España), 5 residuos (Paseo Estación).",
      "Login admin@admin.com / admin123 → Incidencias → Reagrupar con IA.",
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
