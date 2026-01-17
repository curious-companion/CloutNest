import { Redis } from "ioredis";

let redis: Redis;

if (!redis) {
    redis = new Redis(process.env.REDIS_URL!, {
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
        lazyConnect: true,
    });

    redis.on("connect", () => {
        console.log("Redis Connected!");
    });

    redis.on("error", (err) => {
        console.error("Redis error", err);
    });
}

export { redis };