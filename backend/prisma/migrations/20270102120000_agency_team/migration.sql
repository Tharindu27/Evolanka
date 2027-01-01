-- CreateEnum
CREATE TYPE "AgencyGuideStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- AlterTable
ALTER TABLE "GuideBooking" ADD COLUMN     "assignedGuideId" INTEGER;

-- CreateTable
CREATE TABLE "AgencyGuide" (
    "agencyGuideId" SERIAL NOT NULL,
    "tourGuideId" INTEGER NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT NOT NULL,
    "licenseNumber" TEXT,
    "languages" TEXT[],
    "yearsExperience" INTEGER NOT NULL DEFAULT 0,
    "status" "AgencyGuideStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgencyGuide_pkey" PRIMARY KEY ("agencyGuideId")
);

-- CreateIndex
CREATE INDEX "AgencyGuide_tourGuideId_status_idx" ON "AgencyGuide"("tourGuideId", "status");

-- CreateIndex
CREATE INDEX "GuideBooking_assignedGuideId_idx" ON "GuideBooking"("assignedGuideId");

-- AddForeignKey
ALTER TABLE "GuideBooking" ADD CONSTRAINT "GuideBooking_assignedGuideId_fkey" FOREIGN KEY ("assignedGuideId") REFERENCES "AgencyGuide"("agencyGuideId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgencyGuide" ADD CONSTRAINT "AgencyGuide_tourGuideId_fkey" FOREIGN KEY ("tourGuideId") REFERENCES "TourGuide"("tourGuideId") ON DELETE CASCADE ON UPDATE CASCADE;

