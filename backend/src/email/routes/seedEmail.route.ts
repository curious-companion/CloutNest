import { Router } from 'express';
import { requireBackendAuth } from '../../core/middlewares/auth.middleware';
import { seedEmailService } from '../services/seedEmail.service';
import { prisma } from '../../lib/prisma';

const router = Router();

/**
 * Get list of available seed emails
 * GET /api/email/seeds
 */
router.get('/', requireBackendAuth, async (req, res) => {
  try {
    const seeds = await prisma.seedEmail.findMany({
      where: { isActive: true },
      select: {
        id: true,
        email: true,
        provider: true,
        dailyLimit: true,
        isActive: true,
      }
    });

    // Get today's usage for the user
    const userId = (req as any).userId;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const userUsageToday = await prisma.seedEmailLog.count({
      where: {
        userId,
        receivedAt: {
          gte: today
        }
      }
    });

    return res.json({
      seeds: seeds.map(s => ({
        email: s.email,
        provider: s.provider,
        dailyLimit: s.dailyLimit,
        available: true,
      })),
      usage: {
        todayCount: userUsageToday,
        weeklyLimit: seeds.length * 10, // 10 per seed per week
      }
    });
  } catch (error) {
    console.error('Error fetching seeds:', error);
    return res.status(500).json({ error: 'Failed to fetch seed emails' });
  }
});

/**
 * Get seed email statistics (admin only)
 * GET /api/email/seeds/stats
 */
router.get('/stats', requireBackendAuth, async (req, res) => {
  try {
    const stats = await seedEmailService.getSeedStats();
    return res.json({ stats });
  } catch (error) {
    console.error('Error fetching seed stats:', error);
    return res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

/**
 * Add new seed email (admin only)
 * POST /api/email/seeds
 */
router.post('/', requireBackendAuth, async (req, res) => {
  try {
    const { email, provider, password, accessToken, refreshToken, imapHost, imapPort } = req.body;

    if (!email || !provider) {
      return res.status(400).json({ error: 'Email and provider are required' });
    }

    const seed = await prisma.seedEmail.create({
      data: {
        email,
        provider,
        password,
        accessToken,
        refreshToken,
        imapHost,
        imapPort: imapPort || 993,
      }
    });

    return res.json({ seed });
  } catch (error) {
    console.error('Error creating seed:', error);
    return res.status(500).json({ error: 'Failed to create seed email' });
  }
});

/**
 * Update seed email (admin only)
 * PUT /api/email/seeds/:id
 */
router.put('/:id', requireBackendAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const seed = await prisma.seedEmail.update({
      where: { id },
      data: updates
    });

    return res.json({ seed });
  } catch (error) {
    console.error('Error updating seed:', error);
    return res.status(500).json({ error: 'Failed to update seed email' });
  }
});

/**
 * Delete seed email (admin only)
 * DELETE /api/email/seeds/:id
 */
router.delete('/:id', requireBackendAuth, async (req, res) => {
  try {
    const { id } = req.params;

    await prisma.seedEmail.delete({
      where: { id }
    });

    return res.json({ success: true });
  } catch (error) {
    console.error('Error deleting seed:', error);
    return res.status(500).json({ error: 'Failed to delete seed email' });
  }
});

/**
 * Trigger manual check (admin only)
 * POST /api/email/seeds/check
 */
router.post('/check', requireBackendAuth, async (req, res) => {
  try {
    // Trigger immediate check (don't wait)
    seedEmailService.checkAllSeedInboxes().catch(err => {
      console.error('Manual seed check error:', err);
    });

    return res.json({ message: 'Seed inbox check triggered' });
  } catch (error) {
    console.error('Error triggering check:', error);
    return res.status(500).json({ error: 'Failed to trigger check' });
  }
});

export default router;
