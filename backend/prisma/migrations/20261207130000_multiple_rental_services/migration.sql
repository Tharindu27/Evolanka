-- A provider can now register more than one rental service.
-- DropIndex
DROP INDEX "RentalService_providerId_key";

-- CreateIndex
CREATE INDEX "RentalService_providerId_idx" ON "RentalService"("providerId");

