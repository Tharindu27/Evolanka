-- CreateEnum
CREATE TYPE "RentalServiceStatus" AS ENUM ('PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED');

-- CreateTable
CREATE TABLE "RentalService" (
    "rentalId" SERIAL NOT NULL,
    "providerId" INTEGER NOT NULL,
    "reference" TEXT NOT NULL,
    "status" "RentalServiceStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionReason" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "fullName" TEXT NOT NULL,
    "nicOrBr" TEXT,
    "email" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "whatsapp" TEXT,
    "companyName" TEXT NOT NULL,
    "directorDetails" TEXT,
    "companyAddress" TEXT,
    "address" TEXT NOT NULL,
    "province" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "emergencyName" TEXT,
    "emergencyPhone" TEXT,
    "bankName" TEXT,
    "bankBranch" TEXT,
    "accountHolder" TEXT,
    "accountNumber" TEXT,
    "sltdaRegNumber" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RentalService_pkey" PRIMARY KEY ("rentalId")
);

-- CreateTable
CREATE TABLE "RentalServiceDocument" (
    "documentId" SERIAL NOT NULL,
    "rentalId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RentalServiceDocument_pkey" PRIMARY KEY ("documentId")
);

-- CreateIndex
CREATE UNIQUE INDEX "RentalService_providerId_key" ON "RentalService"("providerId");

-- CreateIndex
CREATE UNIQUE INDEX "RentalService_reference_key" ON "RentalService"("reference");

-- CreateIndex
CREATE INDEX "RentalService_status_idx" ON "RentalService"("status");

-- CreateIndex
CREATE UNIQUE INDEX "RentalServiceDocument_rentalId_type_key" ON "RentalServiceDocument"("rentalId", "type");

-- AddForeignKey
ALTER TABLE "RentalService" ADD CONSTRAINT "RentalService_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("providerId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalServiceDocument" ADD CONSTRAINT "RentalServiceDocument_rentalId_fkey" FOREIGN KEY ("rentalId") REFERENCES "RentalService"("rentalId") ON DELETE CASCADE ON UPDATE CASCADE;
