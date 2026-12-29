-- CreateTable
CREATE TABLE "SiteFeedback" (
    "feedbackId" SERIAL NOT NULL,
    "touristId" INTEGER NOT NULL,
    "score" INTEGER NOT NULL,
    "comment" TEXT,
    "allowPublic" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT NOT NULL,
    "itineraryId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SiteFeedback_pkey" PRIMARY KEY ("feedbackId")
);

-- CreateIndex
CREATE INDEX "SiteFeedback_touristId_createdAt_idx" ON "SiteFeedback"("touristId", "createdAt");

-- CreateIndex
CREATE INDEX "SiteFeedback_createdAt_idx" ON "SiteFeedback"("createdAt");

-- AddForeignKey
ALTER TABLE "SiteFeedback" ADD CONSTRAINT "SiteFeedback_touristId_fkey" FOREIGN KEY ("touristId") REFERENCES "Tourist"("touristId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SiteFeedback" ADD CONSTRAINT "SiteFeedback_itineraryId_fkey" FOREIGN KEY ("itineraryId") REFERENCES "Itinerary"("itineraryId") ON DELETE SET NULL ON UPDATE CASCADE;

