-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'RESTRICTED', 'BANNED');

-- AlterTable
ALTER TABLE "Provider" ADD COLUMN     "accountStatus" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "accountStatusAt" TIMESTAMP(3),
ADD COLUMN     "accountStatusReason" TEXT;

-- AlterTable
ALTER TABLE "Tourist" ADD COLUMN     "accountStatus" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "accountStatusAt" TIMESTAMP(3),
ADD COLUMN     "accountStatusReason" TEXT;
