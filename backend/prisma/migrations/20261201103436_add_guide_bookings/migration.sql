-- CreateEnum
CREATE TYPE "GuideBookingStatus" AS ENUM ('PENDING', 'CONFIRMED', 'DECLINED', 'CANCELLED', 'COMPLETED');

-- CreateTable
CREATE TABLE "GuideBooking" (
    "bookingId" SERIAL NOT NULL,
    "reference" TEXT NOT NULL,
    "tourGuideId" INTEGER NOT NULL,
    "touristId" INTEGER NOT NULL,
    "startDate" TEXT NOT NULL,
    "endDate" TEXT NOT NULL,
    "days" INTEGER NOT NULL,
    "guests" INTEGER NOT NULL,
    "totalAmount" INTEGER,
    "notes" TEXT,
    "status" "GuideBookingStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuideBooking_pkey" PRIMARY KEY ("bookingId")
);

-- CreateTable
CREATE TABLE "GuideBlockedDate" (
    "tourGuideId" INTEGER NOT NULL,
    "date" TEXT NOT NULL,

    CONSTRAINT "GuideBlockedDate_pkey" PRIMARY KEY ("tourGuideId","date")
);

-- CreateTable
CREATE TABLE "GuideReview" (
    "reviewId" SERIAL NOT NULL,
    "bookingId" INTEGER NOT NULL,
    "tourGuideId" INTEGER NOT NULL,
    "touristId" INTEGER NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT NOT NULL,
    "reply" TEXT,
    "repliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuideReview_pkey" PRIMARY KEY ("reviewId")
);

-- CreateIndex
CREATE UNIQUE INDEX "GuideBooking_reference_key" ON "GuideBooking"("reference");

-- CreateIndex
CREATE INDEX "GuideBooking_tourGuideId_status_idx" ON "GuideBooking"("tourGuideId", "status");

-- CreateIndex
CREATE INDEX "GuideBooking_touristId_idx" ON "GuideBooking"("touristId");

-- CreateIndex
CREATE UNIQUE INDEX "GuideReview_bookingId_key" ON "GuideReview"("bookingId");

-- CreateIndex
CREATE INDEX "GuideReview_tourGuideId_idx" ON "GuideReview"("tourGuideId");

-- AddForeignKey
ALTER TABLE "GuideBooking" ADD CONSTRAINT "GuideBooking_tourGuideId_fkey" FOREIGN KEY ("tourGuideId") REFERENCES "TourGuide"("tourGuideId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideBooking" ADD CONSTRAINT "GuideBooking_touristId_fkey" FOREIGN KEY ("touristId") REFERENCES "Tourist"("touristId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideBlockedDate" ADD CONSTRAINT "GuideBlockedDate_tourGuideId_fkey" FOREIGN KEY ("tourGuideId") REFERENCES "TourGuide"("tourGuideId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideReview" ADD CONSTRAINT "GuideReview_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "GuideBooking"("bookingId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideReview" ADD CONSTRAINT "GuideReview_tourGuideId_fkey" FOREIGN KEY ("tourGuideId") REFERENCES "TourGuide"("tourGuideId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideReview" ADD CONSTRAINT "GuideReview_touristId_fkey" FOREIGN KEY ("touristId") REFERENCES "Tourist"("touristId") ON DELETE CASCADE ON UPDATE CASCADE;
