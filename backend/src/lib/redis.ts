import { Redis } from "ioredis";

let redis: Redis;

if (!redis) {
    redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
        lazyConnect: false, // Connect immediately
    });

    redis.on("connect", () => {
        console.log("Redis Connected!");
    });

    redis.on("error", (err) => {
        console.error("Redis error:", err.message);
    });
}

export { redis };