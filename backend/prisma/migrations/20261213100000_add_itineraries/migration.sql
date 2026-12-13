-- Saved trip planner itineraries.
-- CreateTable
CREATE TABLE "Itinerary" (
    "itineraryId" SERIAL NOT NULL,
    "touristId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "days" INTEGER NOT NULL,
    "startDate" DATE,
    "startName" TEXT NOT NULL,
    "startLat" DOUBLE PRECISION NOT NULL,
    "startLng" DOUBLE PRECISION NOT NULL,
    "locationIds" INTEGER[],
    "hotelChoices" JSONB NOT NULL DEFAULT '{}',
    "plan" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Itinerary_pkey" PRIMARY KEY ("itineraryId")
);

-- CreateIndex
CREATE INDEX "Itinerary_touristId_idx" ON "Itinerary"("touristId");

-- AddForeignKey
ALTER TABLE "Itinerary" ADD CONSTRAINT "Itinerary_touristId_fkey" FOREIGN KEY ("touristId") REFERENCES "Tourist"("touristId") ON DELETE CASCADE ON UPDATE CASCADE;

