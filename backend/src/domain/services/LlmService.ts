export type LlmMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export interface LlmService {
  isAvailable(): boolean;
  invoke(messages: LlmMessage[]): Promise<string>;
}
