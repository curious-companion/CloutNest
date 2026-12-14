/*
  Warnings:

  - The values [SES_SMTP] on the enum `SenderType` will be removed. If these variants are still used in the database, this will fail.
  - A unique constraint covering the columns `[unsubscribeToken]` on the table `Contact` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "ContactStatus" AS ENUM ('ACTIVE', 'UNSUBSCRIBED', 'BOUNCED', 'COMPLAINED');

-- AlterEnum
BEGIN;
CREATE TYPE "SenderType_new" AS ENUM ('GMAIL_OAUTH', 'SES_CUSTOM_DOMAIN');
ALTER TABLE "EmailAccount" ALTER COLUMN "senderType" TYPE "SenderType_new" USING ("senderType"::text::"SenderType_new");
ALTER TYPE "SenderType" RENAME TO "SenderType_old";
ALTER TYPE "SenderType_new" RENAME TO "SenderType";
DROP TYPE "public"."SenderType_old";
COMMIT;

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SuppressionSource" ADD VALUE 'BOUNCE';
ALTER TYPE "SuppressionSource" ADD VALUE 'COMPLAINT';

-- AlterTable
ALTER TABLE "Contact" ADD COLUMN     "status" "ContactStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "unsubscribeToken" TEXT;

-- AlterTable
ALTER TABLE "EmailAccount" ADD COLUMN     "emailDomainId" TEXT;

-- CreateTable
CREATE TABLE "EmailDomain" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "provider" "EmailProvider" NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "dkimEnabled" BOOLEAN NOT NULL DEFAULT false,
    "mailFromDomain" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailDomain_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignStepLog" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "stepOrder" INTEGER NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "openedAt" TIMESTAMP(3),
    "clickedAt" TIMESTAMP(3),

    CONSTRAINT "CampaignStepLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmailDomain_domain_key" ON "EmailDomain"("domain");

-- CreateIndex
CREATE INDEX "CampaignStepLog_campaignId_contactId_idx" ON "CampaignStepLog"("campaignId", "contactId");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignStepLog_campaignId_contactId_stepOrder_key" ON "CampaignStepLog"("campaignId", "contactId", "stepOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Contact_unsubscribeToken_key" ON "Contact"("unsubscribeToken");

-- CreateIndex
CREATE INDEX "Contact_status_idx" ON "Contact"("status");

-- AddForeignKey
ALTER TABLE "EmailAccount" ADD CONSTRAINT "EmailAccount_emailDomainId_fkey" FOREIGN KEY ("emailDomainId") REFERENCES "EmailDomain"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailDomain" ADD CONSTRAINT "EmailDomain_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
