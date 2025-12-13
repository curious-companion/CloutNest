import { Queue } from "bullmq"

export const trendsQueue = new Queue("trends", {
    connection: { host: "localhost", port: 6379 },
});