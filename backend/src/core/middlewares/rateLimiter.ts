import { Request, Response, NextFunction } from "express";

interface RateLimitStore {
  count: number;
  resetAt: number;
}

// In-memory store keyed by `${ip}:${route}`
const store = new Map<string, RateLimitStore>();

function createLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();

    const entry = store.get(key);

    if (!entry || now > entry.resetAt) {
      store.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count++;

    if (entry.count > maxRequests) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      res.set("Retry-After", String(retryAfter));
      return res.status(429).json({
        error: "Too many requests. Please slow down.",
        retryAfterSeconds: retryAfter,
      });
    }

    return next();
  };
}

// General API: 100 req / 15 min per IP
export const apiLimiter = createLimiter(100, 15 * 60 * 1000);

// Auth endpoints: 10 req / 15 min per IP (brute-force protection)
export const authLimiter = createLimiter(10, 15 * 60 * 1000);

// Broadcast creation: 5 req / hour per IP (prevents accidental spam)
export const broadcastLimiter = createLimiter(5, 60 * 60 * 1000);

// Unsubscribe: 20 req / min (allow legitimate bulk clicks)
export const unsubscribeLimiter = createLimiter(20, 60 * 1000);

// Clear expired entries every 10 minutes to avoid memory leaks
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (now > entry.resetAt) store.delete(key);
  }
}, 10 * 60 * 1000);
