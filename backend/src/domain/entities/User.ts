export type Role = "CITIZEN" | "TECHNICIAN" | "ADMIN";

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
