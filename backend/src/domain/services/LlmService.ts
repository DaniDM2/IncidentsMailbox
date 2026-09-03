export type LlmMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type LlmInvokeOptions = {
  responseFormat?: "json_object";
};

export interface LlmService {
  isAvailable(): boolean;
  invoke(
    messages: LlmMessage[],
    options?: LlmInvokeOptions,
  ): Promise<string>;
}
