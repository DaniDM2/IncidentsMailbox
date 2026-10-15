import type { Role, User } from "../domain/entities/User.js";
import type { InMemoryUserRepository } from "./InMemoryUserRepository.js";

export type DemoUserKey = "citizen" | "technician" | "admin" | "techLead";

export const demoUsers: Record<DemoUserKey, User> = {
  citizen: {
    id: "citizen-1",
    email: "ciudadano@ciudadano.com",
    name: "Ciudadano",
    role: "CITIZEN",
    passwordHash: "hashed:ciudadano123",
  },
  technician: {
    id: "tech-1",
    email: "tecnico@tecnico.com",
    name: "Técnico",
    role: "TECHNICIAN",
    passwordHash: "hashed:tecnico123",
  },
  admin: {
    id: "admin-1",
    email: "admin@admin.com",
    name: "Admin",
    role: "ADMIN",
    passwordHash: "hashed:admin123",
  },
  techLead: {
    id: "tech-lead-1",
    email: "jefe@jefe.com",
    name: "Jefe Técnico",
    role: "TECH_LEAD",
    passwordHash: "hashed:jefe123",
  },
};

export function buildUser(
  overrides: Partial<User> & Pick<User, "id" | "role">,
): User {
  const role: Role = overrides.role;
  return {
    email: overrides.email ?? `${overrides.id}@example.com`,
    name: overrides.name ?? overrides.id,
    passwordHash: overrides.passwordHash ?? "hashed:pw",
    ...overrides,
    role,
  };
}

export function seedDemoUsers(
  users: InMemoryUserRepository,
  keys: readonly DemoUserKey[] = ["citizen", "technician", "admin"],
): void {
  for (const key of keys) {
    users.seed(demoUsers[key]);
  }
}
