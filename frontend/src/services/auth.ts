import { apiBase } from "./apiBase";

export type Role = "CITIZEN" | "TECHNICIAN" | "TECH_LEAD" | "ADMIN";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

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

async function parseJson<T>(response: Response): Promise<T> {
  return response.json() as Promise<T>;
}

export async function login(
  email: string,
  password: string,
): Promise<AuthUser> {
  const response = await fetch(`${apiBase}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(body?.error ?? `Login failed (${response.status})`);
  }

  return parseJson<AuthUser>(response);
}

export async function logout(): Promise<void> {
  const response = await fetch(`${apiBase}/auth/logout`, {
    method: "POST",
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(`Logout failed (${response.status})`);
  }
}

export async function fetchMe(): Promise<AuthUser | null> {
  const response = await fetch(`${apiBase}/auth/me`, {
    credentials: "include",
  });
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Session check failed (${response.status})`);
  }
  return parseJson<AuthUser>(response);
}
