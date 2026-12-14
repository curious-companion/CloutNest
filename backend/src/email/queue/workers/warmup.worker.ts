import { Worker } from "bullmq";
import { redis } from "../../../lib/redis";
import { prisma } from "../../../lib/prisma";
import { warmupQueue } from "../../../core/queue/email.queue";

/**
 * SES/Custom Domain Warmup Schedule (emails/day)
 * Progressive warmup to build sender reputation
 *
 * Day  1–3  :   50
 * Day  4–7  :  100
 * Day  8–14 :  250
 * Day 15–30 :  500
 * Day 31–45 : 1000
 * Day 46+   : 2000
 */
function getSesWarmupLimit(accountAgeDays: number): number {
  if (accountAgeDays <= 3) return 50;
  if (accountAgeDays <= 7) return 100;
  if (accountAgeDays <= 14) return 250;
  if (accountAgeDays <= 30) return 500;
  if (accountAgeDays <= 45) return 1000;
  return 2000;
}

/**
 * Gmail Warmup Schedule (emails/day)
 * More conservative for Gmail OAuth accounts
 *
 * Day  1–7  :  50
 * Day  8–14 : 100
 * Day 15–30 : 200
 * Day 31+   : 500 (Gmail free limit)
 */
function getGmailWarmupLimit(accountAgeDays: number): number {
  if (accountAgeDays <= 7) return 50;
  if (accountAgeDays <= 14) return 100;
  if (accountAgeDays <= 30) return 200;
  return 500; // Gmail free account daily limit
}

export const warmupWorker = new Worker(
  "warmupQueue",
  async () => {
    console.log("[Warmup] Running daily warmup job...");

    // Process SES accounts
    const sesAccounts = await prisma.emailAccount.findMany({
      where: {
        isActive: true,
        isVerified: true,
        provider: "SES"
      },
      select: { id: true, createdAt: true, dailyLimit: true, fromEmail: true },
    });

    // Process Gmail accounts
    const gmailAccounts = await prisma.emailAccount.findMany({
      where: {
        isActive: true,
        isVerified: true,
        provider: "GMAIL"
      },
      select: { id: true, createdAt: true, dailyLimit: true, fromEmail: true },
    });

    const now = Date.now();

    // Update SES accounts
    for (const account of sesAccounts) {
      const ageDays = Math.floor((now - account.createdAt.getTime()) / (1000 * 60 * 60 * 24));
      const targetLimit = getSesWarmupLimit(ageDays);

      if (account.dailyLimit !== targetLimit) {
        await prisma.emailAccount.update({
          where: { id: account.id },
          data: { dailyLimit: targetLimit },
        });
        console.log(
          `[Warmup] SES account ${account.fromEmail}: ` +
          `${account.dailyLimit} → ${targetLimit} emails/day (age: ${ageDays}d)`
        );
      }
    }

    // Update Gmail accounts
    for (const account of gmailAccounts) {
      const ageDays = Math.floor((now - account.createdAt.getTime()) / (1000 * 60 * 60 * 24));
      const targetLimit = getGmailWarmupLimit(ageDays);

      if (account.dailyLimit !== targetLimit) {
        await prisma.emailAccount.update({
          where: { id: account.id },
          data: { dailyLimit: targetLimit },
        });
        console.log(
          `[Warmup] Gmail account ${account.fromEmail}: ` +
          `${account.dailyLimit} → ${targetLimit} emails/day (age: ${ageDays}d)`
        );
      }
    }

    console.log(
      `[Warmup] Completed: ${sesAccounts.length} SES + ${gmailAccounts.length} Gmail accounts processed`
    );
  },
  { connection: redis }
);

/** Schedule warmup to run every day at midnight UTC */
export async function scheduleWarmupJob() {
  await warmupQueue.add(
    "daily-warmup",
    {},
    {
      repeat: { pattern: "0 0 * * *" },
      jobId: "daily-warmup-recurring",
    }
  );
  console.log("[Warmup] Daily warmup job scheduled (runs at midnight UTC)");
}
