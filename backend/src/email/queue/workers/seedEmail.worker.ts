import { Worker, Job } from 'bullmq';
import Redis from 'ioredis';
import { seedEmailService } from '../../services/seedEmail.service';

const connection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

export const seedEmailWorker = new Worker(
  'seed-email-check',
  async (job: Job) => {
    console.log(`[Seed Email Worker] Processing: ${job.name}`);

    try {
      switch (job.name) {
        case 'check-all-seeds':
          await seedEmailService.checkAllSeedInboxes();
          console.log('✅ Checked all seed inboxes');
          break;

        case 'send-delayed-reply':
          // TODO: Implement delayed reply sending
          console.log('✅ Sent delayed reply');
          break;

        default:
          console.log(`Unknown job type: ${job.name}`);
      }
    } catch (error) {
      console.error('[Seed Email Worker] Error:', error);
      throw error;
    }
  },
  {
    connection,
    concurrency: 2, // Process 2 jobs at a time
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 100 },
  }
);

seedEmailWorker.on('completed', (job) => {
  console.log(`[Seed Email Worker] ✅ Completed: ${job.name}`);
});

seedEmailWorker.on('failed', (job, err) => {
  console.error(`[Seed Email Worker] ❌ Failed: ${job?.name}`, err.message);
});

console.log('🔄 Seed email worker started');
