import { z } from "zod";

export const clusterAttachmentSchema = z.object({
  clusterIds: z
    .array(z.string())
    .describe(
      "Zero or one existing cluster id that this new incident should join",
    ),
});

export type ClusterAttachmentLlmOutput = z.infer<
  typeof clusterAttachmentSchema
>;
