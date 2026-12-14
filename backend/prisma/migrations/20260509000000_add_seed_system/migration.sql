-- Seed email accounts table
CREATE TABLE "SeedEmail" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "password" TEXT,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "imapHost" TEXT,
    "imapPort" INTEGER DEFAULT 993,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "dailyLimit" INTEGER NOT NULL DEFAULT 10,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeedEmail_pkey" PRIMARY KEY ("id")
);

-- Seed email logs table
CREATE TABLE "SeedEmailLog" (
    "id" TEXT NOT NULL,
    "seedEmailId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "campaignId" TEXT,
    "broadcastId" TEXT,
    "messageId" TEXT,
    "subject" TEXT,
    "from" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "landedIn" TEXT,
    "markedNotSpamAt" TIMESTAMP(3),
    "repliedAt" TIMESTAMP(3),
    "starredAt" TIMESTAMP(3),
    "replyText" TEXT,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SeedEmailLog_pkey" PRIMARY KEY ("id")
);

-- Seed email daily usage tracking
CREATE TABLE "SeedEmailDailyUsage" (
    "id" TEXT NOT NULL,
    "seedEmailId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "receivedCount" INTEGER NOT NULL DEFAULT 0,
    "repliedCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SeedEmailDailyUsage_pkey" PRIMARY KEY ("id")
);

-- Unique constraints
CREATE UNIQUE INDEX "SeedEmail_email_key" ON "SeedEmail"("email");
CREATE INDEX "SeedEmailLog_seedEmailId_idx" ON "SeedEmailLog"("seedEmailId");
CREATE INDEX "SeedEmailLog_userId_idx" ON "SeedEmailLog"("userId");
CREATE INDEX "SeedEmailLog_receivedAt_idx" ON "SeedEmailLog"("receivedAt");
CREATE UNIQUE INDEX "SeedEmailDailyUsage_seedEmailId_date_key" ON "SeedEmailDailyUsage"("seedEmailId", "date");

-- Foreign keys
ALTER TABLE "SeedEmailLog" ADD CONSTRAINT "SeedEmailLog_seedEmailId_fkey" FOREIGN KEY ("seedEmailId") REFERENCES "SeedEmail"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SeedEmailDailyUsage" ADD CONSTRAINT "SeedEmailDailyUsage_seedEmailId_fkey" FOREIGN KEY ("seedEmailId") REFERENCES "SeedEmail"("id") ON DELETE CASCADE ON UPDATE CASCADE;
