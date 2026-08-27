import type { AuthUser, Role } from "./auth";

export type ManagedUser = AuthUser;

const apiBase = import.meta.env.VITE_API_URL ?? "";

async function parseError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;
  return body?.error ?? `Request failed (${response.status})`;
}

export async function listUsers(): Promise<ManagedUser[]> {
  const response = await fetch(`${apiBase}/admin/users`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<ManagedUser[]>;
}

export async function createUser(input: {
  email: string;
  name: string;
  password: string;
  role: Role;
}): Promise<ManagedUser> {
  const response = await fetch(`${apiBase}/admin/users`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<ManagedUser>;
}

export async function updateUser(
  id: string,
  input: {
    email?: string;
    name?: string;
    password?: string;
    role?: Role;
  },
): Promise<ManagedUser> {
  const response = await fetch(`${apiBase}/admin/users/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<ManagedUser>;
}

export async function deleteUser(id: string): Promise<void> {
  const response = await fetch(`${apiBase}/admin/users/${id}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
}
