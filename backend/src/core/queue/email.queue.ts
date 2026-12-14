import { Queue } from "bullmq";
import { redis } from "../../lib/redis";

const defaultOpts = {
  attempts: 3,
  backoff: { type: "exponential" as const, delay: 5000 },
  removeOnComplete: 100,
  removeOnFail: 200,
};

// Processes individual email sends for broadcasts
export const broadcastQueue = new Queue("broadcastQueue", {
  connection: redis,
  defaultJobOptions: defaultOpts,
});

// Runs daily to escalate per-account daily sending limits
export const warmupQueue = new Queue("warmupQueue", {
  connection: redis,
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: "fixed" as const, delay: 10000 },
    removeOnComplete: 50,
    removeOnFail: 50,
  },
});

// Processes drip campaign step sends every hour
export const campaignQueue = new Queue("campaignQueue", {
  connection: redis,
  defaultJobOptions: defaultOpts,
});
