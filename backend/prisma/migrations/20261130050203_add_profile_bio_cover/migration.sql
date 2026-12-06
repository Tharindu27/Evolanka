-- AlterTable
ALTER TABLE "Provider" ADD COLUMN     "bio" TEXT,
ADD COLUMN     "country" TEXT,
ADD COLUMN     "coverPicture" TEXT,
ADD COLUMN     "dateOfBirth" DATE,
ADD COLUMN     "gender" TEXT,
ADD COLUMN     "nativeLanguage" TEXT;

-- AlterTable
ALTER TABLE "Tourist" ADD COLUMN     "bio" TEXT,
ADD COLUMN     "coverPicture" TEXT,
ADD COLUMN     "dateOfBirth" DATE,
ADD COLUMN     "nativeLanguage" TEXT;
