-- CreateEnum
CREATE TYPE "RentalVehicleStatus" AS ENUM ('AVAILABLE', 'ON_RENT', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "RentalBookingStatus" AS ENUM ('PENDING', 'CONFIRMED', 'DECLINED', 'CANCELLED', 'COMPLETED');

-- CreateTable
CREATE TABLE "RentalVehicle" (
    "vehicleId" SERIAL NOT NULL,
    "rentalId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "dailyRate" INTEGER NOT NULL,
    "seats" INTEGER NOT NULL,
    "transmission" TEXT NOT NULL,
    "fuel" TEXT NOT NULL,
    "plate" TEXT NOT NULL,
    "location" TEXT,
    "imageUrl" TEXT,
    "status" "RentalVehicleStatus" NOT NULL DEFAULT 'AVAILABLE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RentalVehicle_pkey" PRIMARY KEY ("vehicleId")
);

-- CreateTable
CREATE TABLE "RentalBooking" (
    "bookingId" SERIAL NOT NULL,
    "reference" TEXT NOT NULL,
    "rentalId" INTEGER NOT NULL,
    "vehicleId" INTEGER NOT NULL,
    "touristId" INTEGER NOT NULL,
    "startDate" TEXT NOT NULL,
    "endDate" TEXT NOT NULL,
    "days" INTEGER NOT NULL,
    "pickupLocation" TEXT,
    "totalAmount" INTEGER,
    "notes" TEXT,
    "status" "RentalBookingStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RentalBooking_pkey" PRIMARY KEY ("bookingId")
);

-- CreateTable
CREATE TABLE "RentalReview" (
    "reviewId" SERIAL NOT NULL,
    "bookingId" INTEGER NOT NULL,
    "rentalId" INTEGER NOT NULL,
    "touristId" INTEGER NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT NOT NULL,
    "reply" TEXT,
    "repliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RentalReview_pkey" PRIMARY KEY ("reviewId")
);

-- CreateIndex
CREATE INDEX "RentalVehicle_rentalId_idx" ON "RentalVehicle"("rentalId");

-- CreateIndex
CREATE UNIQUE INDEX "RentalBooking_reference_key" ON "RentalBooking"("reference");

-- CreateIndex
CREATE INDEX "RentalBooking_rentalId_status_idx" ON "RentalBooking"("rentalId", "status");

-- CreateIndex
CREATE INDEX "RentalBooking_vehicleId_status_idx" ON "RentalBooking"("vehicleId", "status");

-- CreateIndex
CREATE INDEX "RentalBooking_touristId_idx" ON "RentalBooking"("touristId");

-- CreateIndex
CREATE UNIQUE INDEX "RentalReview_bookingId_key" ON "RentalReview"("bookingId");

-- CreateIndex
CREATE INDEX "RentalReview_rentalId_idx" ON "RentalReview"("rentalId");

-- AddForeignKey
ALTER TABLE "RentalVehicle" ADD CONSTRAINT "RentalVehicle_rentalId_fkey" FOREIGN KEY ("rentalId") REFERENCES "RentalService"("rentalId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalBooking" ADD CONSTRAINT "RentalBooking_rentalId_fkey" FOREIGN KEY ("rentalId") REFERENCES "RentalService"("rentalId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalBooking" ADD CONSTRAINT "RentalBooking_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "RentalVehicle"("vehicleId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalBooking" ADD CONSTRAINT "RentalBooking_touristId_fkey" FOREIGN KEY ("touristId") REFERENCES "Tourist"("touristId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalReview" ADD CONSTRAINT "RentalReview_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "RentalBooking"("bookingId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalReview" ADD CONSTRAINT "RentalReview_rentalId_fkey" FOREIGN KEY ("rentalId") REFERENCES "RentalService"("rentalId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalReview" ADD CONSTRAINT "RentalReview_touristId_fkey" FOREIGN KEY ("touristId") REFERENCES "Tourist"("touristId") ON DELETE CASCADE ON UPDATE CASCADE;
