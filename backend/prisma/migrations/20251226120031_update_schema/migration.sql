-- CreateEnum
CREATE TYPE "DMStatus" AS ENUM ('QUEUED', 'SENT', 'FAILED');

-- CreateTable
CREATE TABLE "DMLog" (
    "id" TEXT NOT NULL,
    "automationId" TEXT NOT NULL,
    "instagramAccountId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "commenterIgId" TEXT NOT NULL,
    "messageText" TEXT NOT NULL,
    "status" "DMStatus" NOT NULL,
    "attempt" INTEGER NOT NULL,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DMLog_pkey" PRIMARY KEY ("id")
);
