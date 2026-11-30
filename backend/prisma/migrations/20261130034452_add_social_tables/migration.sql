-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('TOURIST', 'PROVIDER');

-- CreateEnum
CREATE TYPE "PostVisibility" AS ENUM ('PUBLIC', 'MEMBERS', 'PRIVATE');

-- CreateEnum
CREATE TYPE "PostStatus" AS ENUM ('ACTIVE', 'HIDDEN', 'REMOVED');

-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'VIDEO');

-- CreateEnum
CREATE TYPE "ModerationKind" AS ENUM ('HIDDEN', 'DELETED', 'WARNING', 'SUSPENDED');

-- AlterTable
ALTER TABLE "Provider" ADD COLUMN     "socialSuspendReason" TEXT,
ADD COLUMN     "socialSuspendedUntil" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Tourist" ADD COLUMN     "socialSuspendReason" TEXT,
ADD COLUMN     "socialSuspendedUntil" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Post" (
    "postId" SERIAL NOT NULL,
    "authorType" "AccountType" NOT NULL,
    "touristId" INTEGER,
    "providerId" INTEGER,
    "caption" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL DEFAULT '',
    "tags" TEXT[],
    "serviceType" TEXT,
    "serviceName" TEXT,
    "visibility" "PostVisibility" NOT NULL DEFAULT 'PUBLIC',
    "status" "PostStatus" NOT NULL DEFAULT 'ACTIVE',
    "moderationReason" TEXT,
    "moderatedAt" TIMESTAMP(3),
    "moderatedByName" TEXT,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Post_pkey" PRIMARY KEY ("postId")
);

-- CreateTable
CREATE TABLE "PostMedia" (
    "mediaId" SERIAL NOT NULL,
    "postId" INTEGER NOT NULL,
    "type" "MediaType" NOT NULL,
    "url" TEXT NOT NULL,
    "publicId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostMedia_pkey" PRIMARY KEY ("mediaId")
);

-- CreateTable
CREATE TABLE "PostLike" (
    "likeId" SERIAL NOT NULL,
    "postId" INTEGER NOT NULL,
    "actorType" "AccountType" NOT NULL,
    "actorId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostLike_pkey" PRIMARY KEY ("likeId")
);

-- CreateTable
CREATE TABLE "PostSave" (
    "saveId" SERIAL NOT NULL,
    "postId" INTEGER NOT NULL,
    "actorType" "AccountType" NOT NULL,
    "actorId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostSave_pkey" PRIMARY KEY ("saveId")
);

-- CreateTable
CREATE TABLE "PostComment" (
    "commentId" SERIAL NOT NULL,
    "postId" INTEGER NOT NULL,
    "actorType" "AccountType" NOT NULL,
    "actorId" INTEGER NOT NULL,
    "authorName" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostComment_pkey" PRIMARY KEY ("commentId")
);

-- CreateTable
CREATE TABLE "PostReport" (
    "reportId" SERIAL NOT NULL,
    "postId" INTEGER NOT NULL,
    "reporterType" "AccountType" NOT NULL,
    "reporterId" INTEGER NOT NULL,
    "reporterName" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "note" TEXT,
    "dismissed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostReport_pkey" PRIMARY KEY ("reportId")
);

-- CreateTable
CREATE TABLE "Story" (
    "storyId" SERIAL NOT NULL,
    "authorType" "AccountType" NOT NULL,
    "touristId" INTEGER,
    "providerId" INTEGER,
    "imageUrl" TEXT NOT NULL,
    "publicId" TEXT NOT NULL,
    "caption" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Story_pkey" PRIMARY KEY ("storyId")
);

-- CreateTable
CREATE TABLE "ModerationNotice" (
    "noticeId" SERIAL NOT NULL,
    "accountType" "AccountType" NOT NULL,
    "touristId" INTEGER,
    "providerId" INTEGER,
    "postId" INTEGER,
    "kind" "ModerationKind" NOT NULL,
    "message" TEXT NOT NULL,
    "adminName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModerationNotice_pkey" PRIMARY KEY ("noticeId")
);

-- CreateIndex
CREATE INDEX "Post_status_visibility_createdAt_idx" ON "Post"("status", "visibility", "createdAt");

-- CreateIndex
CREATE INDEX "Post_touristId_idx" ON "Post"("touristId");

-- CreateIndex
CREATE INDEX "Post_providerId_idx" ON "Post"("providerId");

-- CreateIndex
CREATE INDEX "PostMedia_postId_idx" ON "PostMedia"("postId");

-- CreateIndex
CREATE UNIQUE INDEX "PostLike_postId_actorType_actorId_key" ON "PostLike"("postId", "actorType", "actorId");

-- CreateIndex
CREATE INDEX "PostSave_actorType_actorId_idx" ON "PostSave"("actorType", "actorId");

-- CreateIndex
CREATE UNIQUE INDEX "PostSave_postId_actorType_actorId_key" ON "PostSave"("postId", "actorType", "actorId");

-- CreateIndex
CREATE INDEX "PostComment_postId_createdAt_idx" ON "PostComment"("postId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PostReport_postId_reporterType_reporterId_key" ON "PostReport"("postId", "reporterType", "reporterId");

-- CreateIndex
CREATE INDEX "Story_expiresAt_idx" ON "Story"("expiresAt");

-- CreateIndex
CREATE INDEX "ModerationNotice_touristId_idx" ON "ModerationNotice"("touristId");

-- CreateIndex
CREATE INDEX "ModerationNotice_providerId_idx" ON "ModerationNotice"("providerId");

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_touristId_fkey" FOREIGN KEY ("touristId") REFERENCES "Tourist"("touristId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("providerId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostMedia" ADD CONSTRAINT "PostMedia_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("postId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostLike" ADD CONSTRAINT "PostLike_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("postId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostSave" ADD CONSTRAINT "PostSave_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("postId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostComment" ADD CONSTRAINT "PostComment_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("postId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostReport" ADD CONSTRAINT "PostReport_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("postId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Story" ADD CONSTRAINT "Story_touristId_fkey" FOREIGN KEY ("touristId") REFERENCES "Tourist"("touristId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Story" ADD CONSTRAINT "Story_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("providerId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationNotice" ADD CONSTRAINT "ModerationNotice_touristId_fkey" FOREIGN KEY ("touristId") REFERENCES "Tourist"("touristId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationNotice" ADD CONSTRAINT "ModerationNotice_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("providerId") ON DELETE CASCADE ON UPDATE CASCADE;
