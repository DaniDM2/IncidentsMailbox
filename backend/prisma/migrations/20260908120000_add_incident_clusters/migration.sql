-- CreateEnum
CREATE TYPE "ClusterJobStatus" AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "IncidentCluster" (
    "id" TEXT NOT NULL,
    "summary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IncidentCluster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncidentClusterMember" (
    "clusterId" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,

    CONSTRAINT "IncidentClusterMember_pkey" PRIMARY KEY ("clusterId","incidentId")
);

-- CreateTable
CREATE TABLE "ClusterJob" (
    "id" TEXT NOT NULL,
    "status" "ClusterJobStatus" NOT NULL DEFAULT 'PENDING',
    "createdById" TEXT NOT NULL,
    "incidentIds" TEXT[],
    "error" TEXT,
    "resultJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "ClusterJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "IncidentClusterMember_incidentId_idx" ON "IncidentClusterMember"("incidentId");

-- AddForeignKey
ALTER TABLE "IncidentClusterMember" ADD CONSTRAINT "IncidentClusterMember_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "IncidentCluster"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentClusterMember" ADD CONSTRAINT "IncidentClusterMember_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE;
