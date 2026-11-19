-- CreateEnum
CREATE TYPE "HotelStatus" AS ENUM ('PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "HotelRoomStatus" AS ENUM ('AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "HotelFacilityStatus" AS ENUM ('ACTIVE', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "HotelPackageStatus" AS ENUM ('ACTIVE', 'SEASONAL', 'DRAFT');

-- CreateEnum
CREATE TYPE "HotelBookingStatus" AS ENUM ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'DECLINED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "HotelPaymentStatus" AS ENUM ('PAID', 'PARTIAL', 'PAY_AT_PROPERTY');

-- CreateTable
CREATE TABLE "Hotel" (
    "hotelId" SERIAL NOT NULL,
    "providerId" INTEGER NOT NULL,
    "reference" TEXT NOT NULL,
    "status" "HotelStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionReason" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "category" TEXT NOT NULL,
    "propertyType" TEXT,
    "name" TEXT NOT NULL,
    "isChain" BOOLEAN NOT NULL DEFAULT false,
    "starRating" INTEGER,
    "description" TEXT,
    "highlights" TEXT[],
    "province" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "addressLine1" TEXT NOT NULL,
    "addressLine2" TEXT,
    "postalCode" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "checkInTime" TEXT NOT NULL DEFAULT '14:00',
    "checkOutTime" TEXT NOT NULL DEFAULT '12:00',
    "refundPolicyId" TEXT NOT NULL DEFAULT 'refund-2-days',
    "availableAmenities" JSONB NOT NULL DEFAULT '{}',
    "ownerFirstName" TEXT NOT NULL,
    "ownerLastName" TEXT NOT NULL,
    "ownerNationality" TEXT,
    "ownerPhone" TEXT NOT NULL,
    "ownerEmail" TEXT,
    "ownerLanguage" TEXT,
    "ownerAddress1" TEXT,
    "ownerAddress2" TEXT,
    "ownerProvince" TEXT,
    "ownerCity" TEXT,
    "ownerPostalCode" TEXT,
    "ownerCountry" TEXT,
    "bankTransfer" BOOLEAN NOT NULL DEFAULT false,
    "accountHolder" TEXT,
    "bankName" TEXT,
    "branchName" TEXT,
    "accountNumber" TEXT,
    "swiftCode" TEXT,
    "agreementsAcceptedAt" TIMESTAMP(3) NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Hotel_pkey" PRIMARY KEY ("hotelId")
);

-- CreateTable
CREATE TABLE "HotelPhoto" (
    "photoId" SERIAL NOT NULL,
    "hotelId" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "publicId" TEXT,
    "tag" TEXT,
    "originalName" TEXT,
    "mimeType" TEXT,
    "size" INTEGER,
    "isCover" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HotelPhoto_pkey" PRIMARY KEY ("photoId")
);

-- CreateTable
CREATE TABLE "HotelRoom" (
    "roomId" SERIAL NOT NULL,
    "hotelId" INTEGER NOT NULL,
    "roomType" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "beds" JSONB NOT NULL DEFAULT '[]',
    "sizeSqm" INTEGER,
    "bathrooms" INTEGER NOT NULL DEFAULT 1,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "maxGuests" INTEGER NOT NULL DEFAULT 2,
    "floor" INTEGER,
    "amenities" TEXT[],
    "rates" JSONB NOT NULL DEFAULT '[]',
    "photos" JSONB NOT NULL DEFAULT '[]',
    "status" "HotelRoomStatus" NOT NULL DEFAULT 'AVAILABLE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HotelRoom_pkey" PRIMARY KEY ("roomId")
);

-- CreateTable
CREATE TABLE "HotelFacility" (
    "facilityId" SERIAL NOT NULL,
    "hotelId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "location" TEXT,
    "status" "HotelFacilityStatus" NOT NULL DEFAULT 'ACTIVE',
    "description" TEXT,
    "hours" TEXT,
    "metricLabel" TEXT,
    "metricValue" TEXT,
    "occupancyPercent" INTEGER NOT NULL DEFAULT 0,
    "maintenanceNotice" TEXT,
    "imageUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HotelFacility_pkey" PRIMARY KEY ("facilityId")
);

-- CreateTable
CREATE TABLE "HotelPackage" (
    "packageId" SERIAL NOT NULL,
    "hotelId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "duration" TEXT NOT NULL,
    "priceLkr" INTEGER NOT NULL,
    "priceUnit" TEXT NOT NULL DEFAULT 'net / package',
    "description" TEXT,
    "demandBadge" TEXT,
    "isBestSeller" BOOLEAN NOT NULL DEFAULT false,
    "status" "HotelPackageStatus" NOT NULL DEFAULT 'ACTIVE',
    "availableCount" TEXT,
    "tags" TEXT[],
    "imageUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HotelPackage_pkey" PRIMARY KEY ("packageId")
);

-- CreateTable
CREATE TABLE "HotelBooking" (
    "bookingId" SERIAL NOT NULL,
    "reference" TEXT NOT NULL,
    "hotelId" INTEGER NOT NULL,
    "roomId" INTEGER NOT NULL,
    "touristId" INTEGER NOT NULL,
    "checkIn" TEXT NOT NULL,
    "checkOut" TEXT NOT NULL,
    "nights" INTEGER NOT NULL,
    "adults" INTEGER NOT NULL,
    "children" INTEGER NOT NULL DEFAULT 0,
    "mealPlan" TEXT NOT NULL,
    "guestName" TEXT NOT NULL,
    "guestEmail" TEXT NOT NULL,
    "guestPhone" TEXT NOT NULL,
    "specialRequests" TEXT,
    "nightlyRate" INTEGER NOT NULL,
    "baseTotal" INTEGER NOT NULL,
    "serviceCharge" INTEGER NOT NULL,
    "tax" INTEGER NOT NULL,
    "totalAmount" INTEGER NOT NULL,
    "paymentStatus" "HotelPaymentStatus" NOT NULL DEFAULT 'PAY_AT_PROPERTY',
    "status" "HotelBookingStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HotelBooking_pkey" PRIMARY KEY ("bookingId")
);

-- CreateTable
CREATE TABLE "HotelReview" (
    "reviewId" SERIAL NOT NULL,
    "bookingId" INTEGER NOT NULL,
    "hotelId" INTEGER NOT NULL,
    "touristId" INTEGER NOT NULL,
    "rating" INTEGER NOT NULL,
    "title" TEXT,
    "comment" TEXT NOT NULL,
    "categoryScores" JSONB,
    "reply" TEXT,
    "repliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HotelReview_pkey" PRIMARY KEY ("reviewId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Hotel_reference_key" ON "Hotel"("reference");

-- CreateIndex
CREATE INDEX "Hotel_providerId_idx" ON "Hotel"("providerId");

-- CreateIndex
CREATE INDEX "Hotel_status_idx" ON "Hotel"("status");

-- CreateIndex
CREATE INDEX "Hotel_district_idx" ON "Hotel"("district");

-- CreateIndex
CREATE INDEX "HotelPhoto_hotelId_idx" ON "HotelPhoto"("hotelId");

-- CreateIndex
CREATE INDEX "HotelRoom_hotelId_idx" ON "HotelRoom"("hotelId");

-- CreateIndex
CREATE INDEX "HotelFacility_hotelId_idx" ON "HotelFacility"("hotelId");

-- CreateIndex
CREATE INDEX "HotelPackage_hotelId_idx" ON "HotelPackage"("hotelId");

-- CreateIndex
CREATE UNIQUE INDEX "HotelBooking_reference_key" ON "HotelBooking"("reference");

-- CreateIndex
CREATE INDEX "HotelBooking_hotelId_status_idx" ON "HotelBooking"("hotelId", "status");

-- CreateIndex
CREATE INDEX "HotelBooking_roomId_status_idx" ON "HotelBooking"("roomId", "status");

-- CreateIndex
CREATE INDEX "HotelBooking_touristId_idx" ON "HotelBooking"("touristId");

-- CreateIndex
CREATE UNIQUE INDEX "HotelReview_bookingId_key" ON "HotelReview"("bookingId");

-- CreateIndex
CREATE INDEX "HotelReview_hotelId_idx" ON "HotelReview"("hotelId");

-- AddForeignKey
ALTER TABLE "Hotel" ADD CONSTRAINT "Hotel_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("providerId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HotelPhoto" ADD CONSTRAINT "HotelPhoto_hotelId_fkey" FOREIGN KEY ("hotelId") REFERENCES "Hotel"("hotelId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HotelRoom" ADD CONSTRAINT "HotelRoom_hotelId_fkey" FOREIGN KEY ("hotelId") REFERENCES "Hotel"("hotelId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HotelFacility" ADD CONSTRAINT "HotelFacility_hotelId_fkey" FOREIGN KEY ("hotelId") REFERENCES "Hotel"("hotelId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HotelPackage" ADD CONSTRAINT "HotelPackage_hotelId_fkey" FOREIGN KEY ("hotelId") REFERENCES "Hotel"("hotelId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HotelBooking" ADD CONSTRAINT "HotelBooking_hotelId_fkey" FOREIGN KEY ("hotelId") REFERENCES "Hotel"("hotelId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HotelBooking" ADD CONSTRAINT "HotelBooking_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "HotelRoom"("roomId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HotelBooking" ADD CONSTRAINT "HotelBooking_touristId_fkey" FOREIGN KEY ("touristId") REFERENCES "Tourist"("touristId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HotelReview" ADD CONSTRAINT "HotelReview_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "HotelBooking"("bookingId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HotelReview" ADD CONSTRAINT "HotelReview_hotelId_fkey" FOREIGN KEY ("hotelId") REFERENCES "Hotel"("hotelId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HotelReview" ADD CONSTRAINT "HotelReview_touristId_fkey" FOREIGN KEY ("touristId") REFERENCES "Tourist"("touristId") ON DELETE CASCADE ON UPDATE CASCADE;
