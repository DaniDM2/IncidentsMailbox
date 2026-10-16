-- Deduplicate: keep one membership per incident (lowest clusterId)
DELETE FROM "IncidentClusterMember" AS a
USING "IncidentClusterMember" AS b
WHERE a."incidentId" = b."incidentId"
  AND a."clusterId" > b."clusterId";

-- Drop non-unique index and enforce exclusive membership
DROP INDEX IF EXISTS "IncidentClusterMember_incidentId_idx";

CREATE UNIQUE INDEX "IncidentClusterMember_incidentId_key" ON "IncidentClusterMember"("incidentId");
