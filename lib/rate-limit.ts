// Lightweight per-instance rate limiter for public form/application endpoints.
// In multi-instance serverless deployments each instance keeps its own window;
// pair with edge/WAF rate limiting (e.g. Vercel Firewall) for strict global caps.

type Bucket = { count: number; resetAt: number }

const buckets = new Map<string, Bucket>()

function clientKey(request: Request, scope: string) {
  const forwarded = request.headers.get('x-forwarded-for')
  const ip = forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown'
  return `${scope}:${ip}`
}

export function checkRateLimit(
  request: Request,
  scope: string,
  options: { limit: number; windowMs: number },
): { ok: true } | { ok: false; retryAfterSeconds: number } {
  const now = Date.now()
  if (buckets.size > 1000) {
    for (const [k, v] of buckets) {
      if (v.resetAt <= now) buckets.delete(k)
    }
  }

  const key = clientKey(request, scope)
  const existing = buckets.get(key)
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + options.windowMs })
    return { ok: true }
  }

  if (existing.count >= options.limit) {
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) }
  }

  existing.count += 1
  return { ok: true }
}
