import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"

const redisUrl = process.env.UPSTASH_REDIS_REST_URL
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN

const redis =
  redisUrl && redisToken
    ? new Redis({
        url: redisUrl,
        token: redisToken,
      })
    : null

// 5 analyses per IP per hour (stubbed when env vars are missing).
export const analyzeRateLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.fixedWindow(5, "1 h"),
    })
  : null

export async function checkRateLimit(ip: string) {
  if (!analyzeRateLimiter) {
    return { success: true, remaining: 999, resetMs: 0 }
  }
  return analyzeRateLimiter.limit(ip)
}

