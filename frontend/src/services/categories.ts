import { apiBase } from "./apiBase";

export type IncidentCategory = {
  id: string;
  slug: string;
  name: string;
};

async function parseError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;
  return body?.error ?? `Request failed (${response.status})`;
}

export async function listCategories(): Promise<IncidentCategory[]> {
  const response = await fetch(`${apiBase}/categories`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json() as Promise<IncidentCategory[]>;
}
