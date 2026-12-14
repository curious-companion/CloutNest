/*
  Warnings:

  - You are about to drop the column `requiredAttributes` on the `Campaign` table. All the data in the column will be lost.
  - You are about to drop the column `subject` on the `Campaign` table. All the data in the column will be lost.
  - You are about to drop the column `isUnsubscribed` on the `Contact` table. All the data in the column will be lost.
  - You are about to drop the column `emailSendId` on the `EmailEvent` table. All the data in the column will be lost.
  - You are about to drop the column `type` on the `EmailEvent` table. All the data in the column will be lost.
  - You are about to drop the `EmailSend` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `EmailTemplate` table. If the table is not empty, all the data it contains will be lost.
  - Changed the type of `status` on the `Campaign` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `provider` on the `EmailAccount` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Added the required column `eventType` to the `EmailEvent` table without a default value. This is not possible if the table is not empty.
  - Added the required column `recipientId` to the `EmailEvent` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "EmailProvider" AS ENUM ('GMAIL', 'SES');

-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "RecipientState" AS ENUM ('PENDING', 'SENT', 'OPENED', 'CLICKED', 'STOPPED');

-- CreateEnum
CREATE TYPE "EmailEventType" AS ENUM ('SENT', 'OPENED', 'CLICKED', 'REPLIED', 'BOUNCED');

-- CreateEnum
CREATE TYPE "SuppressionSource" AS ENUM ('LINK', 'REPLY', 'MANUAL');

-- DropForeignKey
ALTER TABLE "EmailEvent" DROP CONSTRAINT "EmailEvent_emailSendId_fkey";

-- DropForeignKey
ALTER TABLE "EmailSend" DROP CONSTRAINT "EmailSend_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "EmailSend" DROP CONSTRAINT "EmailSend_contactId_fkey";

-- DropForeignKey
ALTER TABLE "EmailSend" DROP CONSTRAINT "EmailSend_templateId_fkey";

-- DropForeignKey
ALTER TABLE "EmailTemplate" DROP CONSTRAINT "EmailTemplate_campaignId_fkey";

-- AlterTable
ALTER TABLE "Campaign" DROP COLUMN "requiredAttributes",
DROP COLUMN "subject",
ADD COLUMN     "scheduledAt" TIMESTAMP(3),
DROP COLUMN "status",
ADD COLUMN     "status" "CampaignStatus" NOT NULL;

-- AlterTable
ALTER TABLE "Contact" DROP COLUMN "isUnsubscribed";

-- AlterTable
ALTER TABLE "EmailAccount" ADD COLUMN     "warmUpLimit" INTEGER NOT NULL DEFAULT 10,
DROP COLUMN "provider",
ADD COLUMN     "provider" "EmailProvider" NOT NULL,
ALTER COLUMN "dailyLimit" SET DEFAULT 50;

-- AlterTable
ALTER TABLE "EmailEvent" DROP COLUMN "emailSendId",
DROP COLUMN "type",
ADD COLUMN     "eventType" "EmailEventType" NOT NULL,
ADD COLUMN     "recipientId" TEXT NOT NULL;

-- DropTable
DROP TABLE "EmailSend";

-- DropTable
DROP TABLE "EmailTemplate";

-- CreateTable
CREATE TABLE "EmailAccountDailyUsage" (
    "id" TEXT NOT NULL,
    "emailAccountId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "sentCount" INTEGER NOT NULL DEFAULT 0,
    "bounceCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailAccountDailyUsage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignStats" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "sentCount" INTEGER NOT NULL DEFAULT 0,
    "openCount" INTEGER NOT NULL DEFAULT 0,
    "clickCount" INTEGER NOT NULL DEFAULT 0,
    "replyCount" INTEGER NOT NULL DEFAULT 0,
    "stoppedCount" INTEGER NOT NULL DEFAULT 0,
    "bounceCount" INTEGER NOT NULL DEFAULT 0,
    "lastUpdatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignStats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserDailyStats" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "sentCount" INTEGER NOT NULL DEFAULT 0,
    "openCount" INTEGER NOT NULL DEFAULT 0,
    "clickCount" INTEGER NOT NULL DEFAULT 0,
    "replyCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserDailyStats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignStep" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "stepOrder" INTEGER NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "delayHours" INTEGER NOT NULL DEFAULT 0,
    "trackOpens" BOOLEAN NOT NULL DEFAULT false,
    "trackClicks" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignRecipient" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "state" "RecipientState" NOT NULL,
    "lastSentAt" TIMESTAMP(3),
    "nextEligibleAt" TIMESTAMP(3),
    "stoppedAt" TIMESTAMP(3),
    "openedAt" TIMESTAMP(3),
    "clickedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignRecipient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Suppression" (
    "id" TEXT NOT NULL,
    "senderEmail" TEXT NOT NULL,
    "recipientEmail" TEXT NOT NULL,
    "source" "SuppressionSource" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Suppression_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmailAccountDailyUsage_emailAccountId_date_idx" ON "EmailAccountDailyUsage"("emailAccountId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "EmailAccountDailyUsage_emailAccountId_date_key" ON "EmailAccountDailyUsage"("emailAccountId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignStats_campaignId_key" ON "CampaignStats"("campaignId");

-- CreateIndex
CREATE INDEX "UserDailyStats_userId_date_idx" ON "UserDailyStats"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "UserDailyStats_userId_date_key" ON "UserDailyStats"("userId", "date");

-- CreateIndex
CREATE INDEX "CampaignStep_campaignId_idx" ON "CampaignStep"("campaignId");

-- CreateIndex
CREATE INDEX "CampaignRecipient_state_nextEligibleAt_idx" ON "CampaignRecipient"("state", "nextEligibleAt");

-- CreateIndex
CREATE INDEX "CampaignRecipient_campaignId_idx" ON "CampaignRecipient"("campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignRecipient_campaignId_contactId_key" ON "CampaignRecipient"("campaignId", "contactId");

-- CreateIndex
CREATE UNIQUE INDEX "Suppression_senderEmail_recipientEmail_key" ON "Suppression"("senderEmail", "recipientEmail");

-- CreateIndex
CREATE INDEX "Campaign_userId_idx" ON "Campaign"("userId");

-- CreateIndex
CREATE INDEX "Campaign_status_idx" ON "Campaign"("status");

-- CreateIndex
CREATE INDEX "Contact_userId_idx" ON "Contact"("userId");

-- CreateIndex
CREATE INDEX "EmailEvent_recipientId_idx" ON "EmailEvent"("recipientId");

-- AddForeignKey
ALTER TABLE "CampaignStep" ADD CONSTRAINT "CampaignStep_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignRecipient" ADD CONSTRAINT "CampaignRecipient_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignRecipient" ADD CONSTRAINT "CampaignRecipient_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
