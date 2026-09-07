import { PrismaClient, Role, IncidentStatus, IncidentPriority } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

const users = [
  {
    email: "ciudadano@mailbox.local",
    password: "ciudadano123",
    name: "Ciudadano Demo",
    role: Role.CITIZEN,
  },
  {
    email: "tecnico@mailbox.local",
    password: "tecnico123",
    name: "Técnico Demo",
    role: Role.TECHNICIAN,
  },
  {
    email: "admin@mailbox.local",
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

  const citizenId = seededUsers["ciudadano@mailbox.local"];
  const technicianId = seededUsers["tecnico@mailbox.local"];
  const lightingCategoryId = seededCategories["lighting"];
  const wasteCategoryId = seededCategories["waste"];

  await prisma.incident.upsert({
    where: { id: "seed-incident-open" },
    update: {
      title: "Farola apagada",
      description: "La farola de la plaza lleva varios días sin funcionar.",
      address: "Plaza Mayor 1, Madrid",
      latitude: 40.4168,
      longitude: -3.7038,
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
      address: "Plaza Mayor 1, Madrid",
      latitude: 40.4168,
      longitude: -3.7038,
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
      address: "Calle del Sol 12, Madrid",
      latitude: null,
      longitude: null,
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
      address: "Calle del Sol 12, Madrid",
      latitude: null,
      longitude: null,
      status: IncidentStatus.IN_PROGRESS,
      priority: IncidentPriority.MEDIUM,
      categoryId: wasteCategoryId,
      reporterId: citizenId,
      assigneeId: technicianId,
    },
  });

  for (const incident of unclassifiedMirandaIncidents) {
    await prisma.incident.upsert({
      where: { id: incident.id },
      update: {
        title: incident.title,
        description: incident.description,
        address: incident.address,
        latitude: incident.latitude,
        longitude: incident.longitude,
        status: IncidentStatus.OPEN,
        priority: IncidentPriority.MEDIUM,
        categoryId: null,
        reporterId: citizenId,
        assigneeId: null,
      },
      create: {
        id: incident.id,
        title: incident.title,
        description: incident.description,
        address: incident.address,
        latitude: incident.latitude,
        longitude: incident.longitude,
        status: IncidentStatus.OPEN,
        priority: IncidentPriority.MEDIUM,
        categoryId: null,
        reporterId: citizenId,
        assigneeId: null,
      },
    });
  }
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
