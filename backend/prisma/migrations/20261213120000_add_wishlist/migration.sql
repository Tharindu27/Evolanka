-- CreateEnum
CREATE TYPE "WishlistKind" AS ENUM ('LOCATION', 'TOUR_GUIDE', 'RENTAL');

-- CreateTable
CREATE TABLE "WishlistItem" (
    "wishlistItemId" SERIAL NOT NULL,
    "touristId" INTEGER NOT NULL,
    "kind" "WishlistKind" NOT NULL,
    "locationId" INTEGER,
    "tourGuideId" INTEGER,
    "rentalId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WishlistItem_pkey" PRIMARY KEY ("wishlistItemId")
);

-- CreateIndex
CREATE INDEX "WishlistItem_touristId_createdAt_idx" ON "WishlistItem"("touristId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "WishlistItem_touristId_locationId_key" ON "WishlistItem"("touristId", "locationId");

-- CreateIndex
CREATE UNIQUE INDEX "WishlistItem_touristId_tourGuideId_key" ON "WishlistItem"("touristId", "tourGuideId");

-- CreateIndex
CREATE UNIQUE INDEX "WishlistItem_touristId_rentalId_key" ON "WishlistItem"("touristId", "rentalId");

-- AddForeignKey
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_touristId_fkey" FOREIGN KEY ("touristId") REFERENCES "Tourist"("touristId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("locationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_tourGuideId_fkey" FOREIGN KEY ("tourGuideId") REFERENCES "TourGuide"("tourGuideId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_rentalId_fkey" FOREIGN KEY ("rentalId") REFERENCES "RentalService"("rentalId") ON DELETE CASCADE ON UPDATE CASCADE;


-- Exactly one target, and it must match the kind.
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_target_check" CHECK (
    ("kind" = 'LOCATION' AND "locationId" IS NOT NULL AND "tourGuideId" IS NULL AND "rentalId" IS NULL) OR
    ("kind" = 'TOUR_GUIDE' AND "tourGuideId" IS NOT NULL AND "locationId" IS NULL AND "rentalId" IS NULL) OR
    ("kind" = 'RENTAL' AND "rentalId" IS NOT NULL AND "locationId" IS NULL AND "tourGuideId" IS NULL)
);
