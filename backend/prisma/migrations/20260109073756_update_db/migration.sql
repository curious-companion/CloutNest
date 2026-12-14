/*
  Warnings:

  - Added the required column `senderType` to the `EmailAccount` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "SenderType" AS ENUM ('GMAIL_OAUTH', 'SES_SMTP');

-- AlterTable
ALTER TABLE "EmailAccount" ADD COLUMN     "accessToken" TEXT,
ADD COLUMN     "isVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "refreshToken" TEXT,
ADD COLUMN     "senderType" "SenderType" NOT NULL,
ADD COLUMN     "tokenExpiresAt" TIMESTAMP(3);
