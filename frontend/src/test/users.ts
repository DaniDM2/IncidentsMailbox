import type { AuthUser, Role } from "../services/auth";

export type DemoUserKey = "citizen" | "technician" | "admin" | "techLead";

export const demoUsers: Record<DemoUserKey, AuthUser> = {
  citizen: {
    id: "citizen-1",
    email: "ciudadano@ciudadano.com",
    name: "Ciudadano",
    role: "CITIZEN",
  },
  technician: {
    id: "tech-1",
    email: "tecnico@tecnico.com",
    name: "Técnico",
    role: "TECHNICIAN",
  },
  admin: {
    id: "admin-1",
    email: "admin@admin.com",
    name: "Admin",
    role: "ADMIN",
  },
  techLead: {
    id: "tech-lead-1",
    email: "jefe@jefe.com",
    name: "Jefe Técnico",
    role: "TECH_LEAD",
  },
};

export function buildAuthUser(
  overrides: Partial<AuthUser> & Pick<AuthUser, "role">,
): AuthUser {
  const role: Role = overrides.role;
  return {
    id: overrides.id ?? "user-1",
    email: overrides.email ?? `${overrides.id ?? "user"}@example.com`,
    name: overrides.name ?? "Usuario",
    role,
  };
}
