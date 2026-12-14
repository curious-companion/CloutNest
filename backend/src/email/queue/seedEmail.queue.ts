import { Queue } from 'bullmq';
import Redis from 'ioredis';

const connection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

export const seedEmailQueue = new Queue('seed-email-check', { connection });

/**
 * Schedule seed inbox checking
 * Runs every 10 minutes
 */
export async function scheduleSeedEmailChecking() {
  await seedEmailQueue.add(
    'check-all-seeds',
    {},
    {
      repeat: {
        every: 10 * 60 * 1000, // Every 10 minutes
      },
      removeOnComplete: 100,
      removeOnFail: 100,
    }
  );

  console.log('✅ Seed email checking scheduled (every 10 minutes)');
}

/**
 * Schedule a delayed reply
 */
export async function scheduleDelayedReply(data: {
  seedEmailId: string;
  logId: string;
  originalMessageId: string;
  replyText: string;
  delayHours: number;
}) {
  await seedEmailQueue.add(
    'send-delayed-reply',
    data,
    {
      delay: data.delayHours * 60 * 60 * 1000, // Convert hours to ms
      removeOnComplete: true,
      removeOnFail: 50,
    }
  );

  console.log(`📧 Delayed reply scheduled for ${data.delayHours}h`);
}
