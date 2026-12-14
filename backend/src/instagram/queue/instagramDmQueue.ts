import { Queue } from "bullmq";
import { redis } from "../../lib/redis";

export const instagramDmQueue = new Queue("instagramDmQueue", {
    connection: redis,
    defaultJobOptions: {
        attempts: 5,
        backoff: {
            type: "exponential",
            delay: 2000
        },
        removeOnComplete: true,
        removeOnFail: 100
    }
});