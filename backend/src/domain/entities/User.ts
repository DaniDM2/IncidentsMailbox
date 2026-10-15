export type Role = "CITIZEN" | "TECHNICIAN" | "TECH_LEAD" | "ADMIN";

export type User = {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: Role;
};

export type PublicUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

export function canManageUsers(role: Role): boolean {
  return role === "ADMIN";
}

export function hasElevatedPrivileges(role: Role): boolean {
  return role === "ADMIN" || role === "TECH_LEAD";
}

export function isStaff(role: Role): boolean {
  return (
    role === "TECHNICIAN" || role === "ADMIN" || role === "TECH_LEAD"
  );
}

export function isAssignableStaff(role: Role): boolean {
  return isStaff(role);
}
