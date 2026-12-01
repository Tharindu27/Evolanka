-- CreateEnum
CREATE TYPE "TourGuideStatus" AS ENUM ('PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "PostVisibility" AS ENUM ('PUBLIC', 'MEMBERS', 'PRIVATE');

-- CreateEnum
CREATE TYPE "PostAuthor" AS ENUM ('TOURIST', 'PROVIDER');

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

-- CreateTable
CREATE TABLE "Post" (
    "postId" SERIAL NOT NULL,
    "authorType" "PostAuthor" NOT NULL,
    "touristId" INTEGER,
    "providerId" INTEGER,
    "caption" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL DEFAULT '',
    "tags" TEXT[],
    "serviceType" TEXT,
    "serviceName" TEXT,
    "visibility" "PostVisibility" NOT NULL DEFAULT 'PUBLIC',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Post_pkey" PRIMARY KEY ("postId")
);

-- CreateTable
CREATE TABLE "PostMedia" (
    "mediaId" SERIAL NOT NULL,
    "postId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PostMedia_pkey" PRIMARY KEY ("mediaId")
);

-- CreateIndex
CREATE UNIQUE INDEX "TourGuide_providerId_key" ON "TourGuide"("providerId");

-- CreateIndex
CREATE UNIQUE INDEX "TourGuide_reference_key" ON "TourGuide"("reference");

-- CreateIndex
CREATE INDEX "TourGuide_status_idx" ON "TourGuide"("status");

-- CreateIndex
CREATE UNIQUE INDEX "TourGuideDocument_tourGuideId_type_key" ON "TourGuideDocument"("tourGuideId", "type");

-- CreateIndex
CREATE INDEX "Post_touristId_idx" ON "Post"("touristId");

-- CreateIndex
CREATE INDEX "Post_providerId_idx" ON "Post"("providerId");

-- CreateIndex
CREATE INDEX "PostMedia_postId_idx" ON "PostMedia"("postId");

-- AddForeignKey
ALTER TABLE "TourGuide" ADD CONSTRAINT "TourGuide_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("providerId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TourGuideDocument" ADD CONSTRAINT "TourGuideDocument_tourGuideId_fkey" FOREIGN KEY ("tourGuideId") REFERENCES "TourGuide"("tourGuideId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_touristId_fkey" FOREIGN KEY ("touristId") REFERENCES "Tourist"("touristId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("providerId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostMedia" ADD CONSTRAINT "PostMedia_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("postId") ON DELETE CASCADE ON UPDATE CASCADE;
