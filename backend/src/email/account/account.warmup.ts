import { Response } from "express";
import { AuthedRequest } from "../../core/middlewares/auth.middleware";
import { prisma } from "../../lib/prisma";
import dayjs from "dayjs";

/**
 * Get warmup status for all user's email accounts
 * Shows current progress, limits, and projected timeline
 */
export async function getWarmupStatusController(
  req: AuthedRequest,
  res: Response
) {
  try {
    const userId = req.userId!;

    const accounts = await prisma.emailAccount.findMany({
      where: { userId, isActive: true },
      select: {
        id: true,
        provider: true,
        senderType: true,
        fromEmail: true,
        fromName: true,
        dailyLimit: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const warmupData = await Promise.all(
      accounts.map(async (account) => {
        const ageDays = dayjs().diff(dayjs(account.createdAt), "day");
        const today = dayjs().startOf("day").toDate();

        // Get today's usage
        const usage = await prisma.emailAccountDailyUsage.findUnique({
          where: {
            emailAccountId_date: {
              emailAccountId: account.id,
              date: today,
            },
          },
        });

        const sentToday = usage?.sentCount ?? 0;

        // Calculate warmup progress
        const warmupSchedule = getWarmupSchedule(account.provider);
        const maxLimit = warmupSchedule[warmupSchedule.length - 1].limit;
        const warmupProgress = Math.min(
          (account.dailyLimit / maxLimit) * 100,
          100
        );

        // Find current and next stage
        const currentStage = warmupSchedule.find(
          (stage) => stage.limit === account.dailyLimit
        );
        const nextStageIndex = warmupSchedule.findIndex(
          (stage) => stage.limit > account.dailyLimit
        );
        const nextStage =
          nextStageIndex >= 0 ? warmupSchedule[nextStageIndex] : null;

        const daysUntilNextStage = nextStage
          ? Math.max(0, nextStage.minDays - ageDays)
          : 0;

        return {
          accountId: account.id,
          email: account.fromEmail,
          name: account.fromName,
          provider: account.provider,
          senderType: account.senderType,

          warmup: {
            ageDays,
            currentLimit: account.dailyLimit,
            maxLimit,
            progress: Math.round(warmupProgress),
            isComplete: warmupProgress >= 100,

            currentStage: currentStage
              ? `Day ${currentStage.minDays}+: ${currentStage.limit}/day`
              : "Custom",
            nextStage: nextStage
              ? {
                  limit: nextStage.limit,
                  minDays: nextStage.minDays,
                  daysRemaining: daysUntilNextStage,
                  description: `Day ${nextStage.minDays}+: ${nextStage.limit}/day`,
                }
              : null,
          },

          usage: {
            sentToday,
            remainingToday: Math.max(0, account.dailyLimit - sentToday),
            percentUsed: Math.round((sentToday / account.dailyLimit) * 100),
          },

          timeline: getWarmupTimeline(account.provider, ageDays),
        };
      })
    );

    return res.json({ accounts: warmupData });
  } catch (error) {
    console.error("[Warmup] Error fetching warmup status:", error);
    return res.status(500).json({ error: "Failed to fetch warmup status" });
  }
}

/**
 * Get warmup schedule based on provider
 */
function getWarmupSchedule(provider: string) {
  if (provider === "GMAIL") {
    return [
      { minDays: 1, limit: 50, label: "Week 1" },
      { minDays: 8, limit: 100, label: "Week 2" },
      { minDays: 15, limit: 200, label: "Weeks 3-4" },
      { minDays: 31, limit: 500, label: "Month 2+" },
    ];
  }

  // SES
  return [
    { minDays: 1, limit: 50, label: "Days 1-3" },
    { minDays: 4, limit: 100, label: "Days 4-7" },
    { minDays: 8, limit: 250, label: "Week 2" },
    { minDays: 15, limit: 500, label: "Weeks 3-4" },
    { minDays: 31, limit: 1000, label: "Month 2" },
    { minDays: 46, limit: 2000, label: "Month 2+" },
  ];
}

/**
 * Get projected timeline for warmup completion
 */
function getWarmupTimeline(provider: string, currentAgeDays: number) {
  const schedule = getWarmupSchedule(provider);
  const maxLimit = schedule[schedule.length - 1];

  return schedule.map((stage) => ({
    day: stage.minDays,
    limit: stage.limit,
    label: stage.label,
    status:
      currentAgeDays >= stage.minDays
        ? "completed"
        : currentAgeDays >= stage.minDays - 7
        ? "upcoming"
        : "future",
    daysRemaining: Math.max(0, stage.minDays - currentAgeDays),
  }));
}

/**
 * Get aggregated warmup statistics for user dashboard
 */
export async function getWarmupStatsController(
  req: AuthedRequest,
  res: Response
) {
  try {
    const userId = req.userId!;

    const accounts = await prisma.emailAccount.findMany({
      where: { userId, isActive: true },
      select: {
        id: true,
        provider: true,
        dailyLimit: true,
        createdAt: true,
      },
    });

    const today = dayjs().startOf("day").toDate();

    const usageToday = await prisma.emailAccountDailyUsage.findMany({
      where: {
        emailAccountId: { in: accounts.map((a) => a.id) },
        date: today,
      },
    });

    const totalSentToday = usageToday.reduce(
      (sum, u) => sum + u.sentCount,
      0
    );
    const totalDailyLimit = accounts.reduce(
      (sum, a) => sum + a.dailyLimit,
      0
    );

    const accountsInWarmup = accounts.filter((account) => {
      const ageDays = dayjs().diff(dayjs(account.createdAt), "day");
      const schedule = getWarmupSchedule(account.provider);
      const maxLimit = schedule[schedule.length - 1].limit;
      return account.dailyLimit < maxLimit;
    });

    return res.json({
      totalAccounts: accounts.length,
      accountsInWarmup: accountsInWarmup.length,
      accountsFullyWarmed: accounts.length - accountsInWarmup.length,

      limits: {
        dailyTotal: totalDailyLimit,
        sentToday: totalSentToday,
        remainingToday: totalDailyLimit - totalSentToday,
      },

      breakdown: {
        gmail: accounts.filter((a) => a.provider === "GMAIL").length,
        ses: accounts.filter((a) => a.provider === "SES").length,
      },
    });
  } catch (error) {
    console.error("[Warmup] Error fetching stats:", error);
    return res.status(500).json({ error: "Failed to fetch warmup stats" });
  }
}
