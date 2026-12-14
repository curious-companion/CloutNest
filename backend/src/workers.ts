import "dotenv/config";
import { broadcastWorker } from "./email/queue/workers/broadcast.worker";
import { warmupWorker, scheduleWarmupJob } from "./email/queue/workers/warmup.worker";
import { campaignWorker, scheduleCampaignJob } from "./email/queue/workers/campaign.worker";
import { campaignQueue } from "./core/queue/email.queue";
import { instagramDmWorker } from "./instagram/queue/workers/instagramDmWorker";
import { seedEmailWorker } from "./email/queue/workers/seedEmail.worker";
import { scheduleSeedEmailChecking } from "./email/queue/seedEmail.queue";

async function start() {
  console.log("[Workers] Starting all workers...");

  // Register repeating scheduled jobs (idempotent — safe to call on every restart)
  await scheduleWarmupJob();
  await scheduleCampaignJob();
  await scheduleSeedEmailChecking();

  // Workers are already instantiated by their imports above — just log readiness
  broadcastWorker.on("completed", (job) =>
    console.log(`[Broadcast] Job ${job.id} completed`)
  );
  broadcastWorker.on("failed", (job, err) =>
    console.error(`[Broadcast] Job ${job?.id} failed:`, err.message)
  );

  warmupWorker.on("completed", () => console.log("[Warmup] Daily limit update completed"));
  warmupWorker.on("failed", (_, err) => console.error("[Warmup] Job failed:", err.message));

  campaignWorker.on("active", (job) => console.log(`[Campaign] Job ${job.id} started processing`));
  campaignWorker.on("completed", (job) => console.log(`[Campaign] Job ${job.id} completed`));
  campaignWorker.on("failed", (job, err) => console.error(`[Campaign] Job ${job?.id} failed:`, err.message));

  // Also listen on queue for job additions
  campaignQueue.on("add", (job) => console.log(`[Campaign] Job ${job.id} added to queue`));
  campaignQueue.on("failed", (job, err) => console.error(`[Campaign] Queue error - Job ${job?.id}:`, err.message));

  instagramDmWorker.on("completed", (job) =>
    console.log(`[Instagram] DM job ${job.id} completed`)
  );

  seedEmailWorker.on("completed", (job) =>
    console.log(`[Seed Email] Job ${job.id} completed`)
  );
  seedEmailWorker.on("failed", (job, err) =>
    console.error(`[Seed Email] Job ${job?.id} failed:`, err.message)
  );

  console.log("[Workers] All workers running.");
}

start().catch((err) => {
  console.error("[Workers] Fatal startup error:", err);
  process.exit(1);
});
