import { PrismaClient, Role, IncidentStatus } from "@prisma/client";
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
      categoryId: wasteCategoryId,
      reporterId: citizenId,
      assigneeId: technicianId,
    },
  });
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
