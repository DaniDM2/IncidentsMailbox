export type HealthResponse = {
  status: string;
  database: string;
};

const apiBase = import.meta.env.VITE_API_URL ?? "";

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch(`${apiBase}/health`);
  if (!response.ok) {
    throw new Error(`Health check failed (${response.status})`);
  }
  return response.json() as Promise<HealthResponse>;
}
