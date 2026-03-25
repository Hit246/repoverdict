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

const memory = new Map<string, { expiresAt: number; value: string }>()

export async function getCachedValue<T>(key: string): Promise<T | null> {
  if (!redis) {
    const v = memory.get(key)
    if (!v) return null
    if (Date.now() > v.expiresAt) {
      memory.delete(key)
      return null
    }
    try {
      return JSON.parse(v.value) as T
    } catch {
      return null
    }
  }

  const raw = await redis.get<string>(key)
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export async function setCachedValue<T>(key: string, value: T, ttlSeconds: number) {
  if (!redis) {
    memory.set(key, { expiresAt: Date.now() + ttlSeconds * 1000, value: JSON.stringify(value) })
    return
  }
  await redis.set(key, JSON.stringify(value), { ex: ttlSeconds })
}

