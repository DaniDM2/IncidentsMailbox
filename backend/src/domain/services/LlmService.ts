export type LlmMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type LlmInvokeOptions = {
  responseFormat?: "json_object";
};

export type LlmStructuredSchema = "incident_classification";

export interface LlmService {
  isAvailable(): boolean;
  invoke(
    messages: LlmMessage[],
    options?: LlmInvokeOptions,
  ): Promise<string>;
  invokeStructured(
    messages: LlmMessage[],
    schema: LlmStructuredSchema,
  ): Promise<Record<string, unknown>>;
}
