-- AlterTable
ALTER TABLE "Itinerary" ADD COLUMN     "countMode" TEXT NOT NULL DEFAULT 'travel',
ADD COLUMN     "endLat" DOUBLE PRECISION,
ADD COLUMN     "endLng" DOUBLE PRECISION,
ADD COLUMN     "endName" TEXT;

-- AlterTable
ALTER TABLE "Location" ADD COLUMN     "visitMinutes" INTEGER;

-- CreateTable
CREATE TABLE "RoadLeg" (
    "fromKey" TEXT NOT NULL,
    "toKey" TEXT NOT NULL,
    "km" DOUBLE PRECISION NOT NULL,
    "minutes" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoadLeg_pkey" PRIMARY KEY ("fromKey","toKey")
);

