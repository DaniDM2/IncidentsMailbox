export const LLM_RATE_LIMIT_CODE = "LLM_RATE_LIMIT";

export const LLM_RATE_LIMIT_USER_MESSAGE =
  "Se ha alcanzado el límite temporal de uso de la IA del proveedor. No es un fallo de la aplicación. Espera un rato e inténtalo de nuevo";

export function isLlmRateLimitError(message: string): boolean {
  const normalized = message.toLowerCase();
  return (
    message === LLM_RATE_LIMIT_CODE ||
    message === LLM_RATE_LIMIT_USER_MESSAGE ||
    /\b429\b/.test(message) ||
    normalized.includes("rate limit") ||
    normalized.includes("tokens per minute") ||
    normalized.includes("requests per minute") ||
    normalized.includes('"code":"rate_limit') ||
    normalized.includes("tpm")
  );
}

export function formatLlmFailureMessage(error: unknown): string {
  const message =
    error instanceof Error ? error.message : "Recluster failed";
  if (isLlmRateLimitError(message)) {
    return LLM_RATE_LIMIT_USER_MESSAGE;
  }
  return message;
}
