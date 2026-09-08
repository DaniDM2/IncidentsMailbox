import { z } from "zod";

export const clusterAttachmentSchema = z.object({
  clusterIds: z
    .array(z.string())
    .describe(
      "Zero or more existing cluster ids that this new incident should join",
    ),
});

export type ClusterAttachmentLlmOutput = z.infer<
  typeof clusterAttachmentSchema
>;
