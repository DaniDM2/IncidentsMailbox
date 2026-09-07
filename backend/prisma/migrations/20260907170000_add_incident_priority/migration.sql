-- CreateEnum
CREATE TYPE "IncidentPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- AlterTable
ALTER TABLE "Incident" ADD COLUMN "priority" "IncidentPriority" NOT NULL DEFAULT 'MEDIUM';
