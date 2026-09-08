import { z } from "zod";

export const CLUSTER_SUMMARY_DESCRIPTION =
  "Spanish paragraph for the admin: what happens, where, how many affected, time range";

export function clusterSummaryField() {
  return z.string().describe(CLUSTER_SUMMARY_DESCRIPTION);
}
