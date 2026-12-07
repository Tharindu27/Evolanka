-- Application documents now live on Cloudinary; the column holds the file's URL.
-- Existing rows keep their local uploads path, which the API still reads.
ALTER TABLE "TourGuideDocument" RENAME COLUMN "storagePath" TO "url";
ALTER TABLE "RentalServiceDocument" RENAME COLUMN "storagePath" TO "url";
