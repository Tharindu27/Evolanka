-- A provider can now register more than one tour guide profile.
-- DropIndex
DROP INDEX "TourGuide_providerId_key";

-- CreateIndex
CREATE INDEX "TourGuide_providerId_idx" ON "TourGuide"("providerId");

