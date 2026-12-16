import type { NextFunction, Request, Response } from "express";

interface Bucket {
  attempts: number[];
}

export interface RateLimiterHandle {
  middleware: (req: Request, res: Response, next: NextFunction) => void;
  resetKey: (req: Request) => void;
}

export function createRateLimiter(options: {
  windowMs: number;
  maxAttempts: number;
  keyBuilder?: (req: Request) => string;
  message: string;
}): RateLimiterHandle {
  const buckets = new Map<string, Bucket>();

  const resolveKey = (req: Request): string => {
    if (options.keyBuilder) return options.keyBuilder(req);
    return req.ip || "local";
  };

  const middleware = (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = resolveKey(req);
    const existing = buckets.get(key) ?? { attempts: [] };
    existing.attempts = existing.attempts.filter((ts) => now - ts < options.windowMs);

    if (existing.attempts.length >= options.maxAttempts) {
      const oldest = existing.attempts[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((options.windowMs - (now - oldest)) / 1000));
      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.status(429).json({
        message: `${options.message} Inténtalo de nuevo en ${retryAfterSeconds} s.`,
        retryAfterSeconds,
      });
      return;
    }

    existing.attempts.push(now);
    buckets.set(key, existing);
    next();
  };

  const resetKey = (req: Request) => {
    buckets.delete(resolveKey(req));
  };

  return { middleware, resetKey };
}
