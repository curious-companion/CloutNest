import { Request, Response } from 'express';
import dayjs from 'dayjs';
import { prisma } from '../../lib/prisma';

export const getDashboardStats = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Fetch all stats in parallel
    const [
      campaignsCount,
      activeCampaigns,
      broadcastsCount,
      contactsCount,
      emailAccountsCount,
      instagramAccountsCount,
      automationsCount,
      todayUsage,
      recentActivity
    ] = await Promise.all([
      // Email campaigns
      prisma.campaign.count({
        where: { userId }
      }),

      // Active campaigns
      prisma.campaign.findMany({
        where: {
          userId,
          status: 'ACTIVE'
        },
        select: {
          id: true,
          name: true,
          status: true,
          createdAt: true,
          stats: true
        },
        take: 5
      }),

      // Broadcasts
      prisma.broadcast.count({
        where: { userId }
      }),

      // Contacts
      prisma.contact.count({
        where: {
          userId,
          status: 'ACTIVE'
        }
      }),

      // Email accounts
      prisma.emailAccount.count({
        where: {
          userId,
          isActive: true
        }
      }),

      // Instagram accounts
      prisma.instagramAccount.count({
        where: { userId }
      }),

      // Instagram automations
      prisma.automation.count({
        where: {
          userId,
          isActive: true
        }
      }),

      // Today's email usage
      getTodayEmailUsage(userId),

      // Recent activity (last 10 actions)
      getRecentActivity(userId)
    ]);

    // Calculate total stats from campaigns
    const campaignStats = activeCampaigns.reduce((acc, campaign) => {
      if (campaign.stats) {
        acc.sent += campaign.stats.sentCount;
        acc.opens += campaign.stats.openCount;
        acc.clicks += campaign.stats.clickCount;
        acc.replies += campaign.stats.replyCount;
      }
      return acc;
    }, { sent: 0, opens: 0, clicks: 0, replies: 0 });

    return res.json({
      overview: {
        campaigns: {
          total: campaignsCount,
          active: activeCampaigns.length,
        },
        broadcasts: broadcastsCount,
        contacts: contactsCount,
        emailAccounts: emailAccountsCount,
        instagramAccounts: instagramAccountsCount,
        automations: automationsCount,
      },
      emailStats: {
        ...campaignStats,
        todaySent: todayUsage.sent,
        todayLimit: todayUsage.limit,
        todayRemaining: todayUsage.remaining,
      },
      activeCampaigns: activeCampaigns.map(c => ({
        id: c.id,
        name: c.name,
        status: c.status,
        createdAt: c.createdAt,
        sent: c.stats?.sentCount || 0,
        opens: c.stats?.openCount || 0,
        clicks: c.stats?.clickCount || 0,
      })),
      recentActivity,
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    return res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
};

async function getTodayEmailUsage(userId: string) {
  const today = dayjs().format('YYYY-MM-DD');

  const accounts = await prisma.emailAccount.findMany({
    where: {
      userId,
      isActive: true
    },
    select: {
      id: true,
      dailyLimit: true
    }
  });

  const totalLimit = accounts.reduce((sum, acc) => sum + acc.dailyLimit, 0);

  const usageRecords = await prisma.emailAccountDailyUsage.findMany({
    where: {
      emailAccountId: { in: accounts.map(a => a.id) },
      date: new Date(today)
    }
  });

  const totalSent = usageRecords.reduce((sum, record) => sum + record.sentCount, 0);

  return {
    sent: totalSent,
    limit: totalLimit,
    remaining: totalLimit - totalSent
  };
}

async function getRecentActivity(userId: string) {
  // Get recent campaigns
  const recentCampaigns = await prisma.campaign.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 3,
    select: {
      id: true,
      name: true,
      status: true,
      createdAt: true,
    }
  });

  // Get recent broadcasts
  const recentBroadcasts = await prisma.broadcast.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 3,
    select: {
      id: true,
      name: true,
      status: true,
      sentAt: true,
      createdAt: true,
    }
  });

  // Get recent automations
  const recentAutomations = await prisma.automation.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 2,
    select: {
      id: true,
      triggerType: true,
      isActive: true,
      createdAt: true,
    }
  });

  // Combine and sort by date
  const activities: any[] = [
    ...recentCampaigns.map(c => ({
      type: 'campaign',
      action: 'created',
      title: c.name,
      status: c.status,
      timestamp: c.createdAt,
      id: c.id,
    })),
    ...recentBroadcasts.map(b => ({
      type: 'broadcast',
      action: b.sentAt ? 'sent' : 'created',
      title: b.name,
      status: b.status,
      timestamp: b.sentAt || b.createdAt,
      id: b.id,
    })),
    ...recentAutomations.map(a => ({
      type: 'automation',
      action: 'created',
      title: `${a.triggerType} automation`,
      status: a.isActive ? 'ACTIVE' : 'PAUSED',
      timestamp: a.createdAt,
      id: a.id,
    }))
  ];

  return activities
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 10);
}
