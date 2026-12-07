-- CreateEnum
CREATE TYPE "TourGuideStatus" AS ENUM ('PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED');


-- CreateTable
CREATE TABLE "TourGuide" (
    "tourGuideId" SERIAL NOT NULL,
    "providerId" INTEGER NOT NULL,
    "reference" TEXT NOT NULL,
    "status" "TourGuideStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionReason" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "guideTypes" TEXT[],
    "accountTypes" TEXT[],
    "expertise" TEXT[],
    "fullName" TEXT NOT NULL,
    "idNumber" TEXT NOT NULL,
    "dateOfBirth" TIMESTAMP(3),
    "nationality" TEXT,
    "address" TEXT,
    "mobile" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "sltdaRegistered" BOOLEAN NOT NULL DEFAULT false,
    "licenseNumber" TEXT,
    "guideNo" TEXT,
    "issuingAuthority" TEXT,
    "tbRegNo" TEXT,
    "yearsExperience" INTEGER NOT NULL,
    "guideLevels" TEXT[],
    "languages" TEXT[],
    "skills" TEXT[],
    "tourTypes" TEXT[],
    "regions" TEXT[],
    "customToursAvailable" BOOLEAN NOT NULL DEFAULT false,
    "availability" TEXT[],
    "advanceBookingDays" INTEGER NOT NULL,
    "cancellationPolicy" TEXT NOT NULL,
    "pricePerDay" INTEGER,
    "providesVehicle" BOOLEAN NOT NULL DEFAULT false,
    "vehicleType" TEXT,
    "vehicleCapacity" INTEGER,
    "driverIncluded" BOOLEAN NOT NULL DEFAULT false,
    "fuelIncluded" BOOLEAN NOT NULL DEFAULT false,
    "vehicleModel" TEXT,
    "vehicleDetails" TEXT,
    "vehicleAvailable" BOOLEAN NOT NULL DEFAULT true,
    "emergencyName" TEXT NOT NULL,
    "emergencyPhone" TEXT NOT NULL,
    "emergencyRelationship" TEXT,
    "bankName" TEXT NOT NULL,
    "bankBranch" TEXT NOT NULL,
    "accountHolder" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "accountType" TEXT NOT NULL,
    "agreementsAcceptedAt" TIMESTAMP(3) NOT NULL,
    "headline" TEXT,
    "bio" TEXT,
    "primaryRegion" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TourGuide_pkey" PRIMARY KEY ("tourGuideId")
);

-- CreateTable
CREATE TABLE "TourGuideDocument" (
    "documentId" SERIAL NOT NULL,
    "tourGuideId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TourGuideDocument_pkey" PRIMARY KEY ("documentId")
);

-- CreateIndex
CREATE UNIQUE INDEX "TourGuide_providerId_key" ON "TourGuide"("providerId");

-- CreateIndex
CREATE UNIQUE INDEX "TourGuide_reference_key" ON "TourGuide"("reference");

-- CreateIndex
CREATE INDEX "TourGuide_status_idx" ON "TourGuide"("status");

-- CreateIndex
CREATE UNIQUE INDEX "TourGuideDocument_tourGuideId_type_key" ON "TourGuideDocument"("tourGuideId", "type");

-- AddForeignKey
ALTER TABLE "TourGuide" ADD CONSTRAINT "TourGuide_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("providerId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TourGuideDocument" ADD CONSTRAINT "TourGuideDocument_tourGuideId_fkey" FOREIGN KEY ("tourGuideId") REFERENCES "TourGuide"("tourGuideId") ON DELETE CASCADE ON UPDATE CASCADE;
