/**
 * A fixed-window request counter, per client, held in this process.
 *
 * Scope, stated plainly: this protects one Node process from one noisy client.
 * It is not a defence against a distributed flood, and on a platform that runs
 * several instances each keeps its own count, so the effective limit is the
 * stated one multiplied by the number of instances. The right place for a real
 * limit is the edge — a WAF, or a shared store such as Redis. This exists
 * because an unauthenticated JSON endpoint should not be trivially loopable,
 * and because the cost of saying so in twenty lines is close to nothing.
 */

const WINDOW_MS = 60_000;
const LIMIT = 120;

// A limiter that remembers every client that ever called is itself a way to
// exhaust memory, so the table is swept and then capped.
const MAX_CLIENTS = 5_000;

const windows = new Map();

export function rateLimit(key, now = Date.now(), { limit = LIMIT, windowMs = WINDOW_MS } = {}) {
  const current = windows.get(key);

  if (!current || now >= current.resetAt) {
    if (windows.size >= MAX_CLIENTS) sweep(now);
    const resetAt = now + windowMs;
    windows.set(key, { count: 1, resetAt });
    return { allowed: true, limit, remaining: limit - 1, resetAt };
  }

  current.count += 1;

  return {
    allowed: current.count <= limit,
    limit,
    remaining: Math.max(0, limit - current.count),
    resetAt: current.resetAt,
  };
}

function sweep(now) {
  for (const [key, window] of windows) {
    if (now >= window.resetAt) windows.delete(key);
  }

  // Still full of live windows: drop the oldest rather than grow without bound.
  if (windows.size >= MAX_CLIENTS) {
    const oldest = [...windows.entries()]
      .sort((a, b) => a[1].resetAt - b[1].resetAt)
      .slice(0, Math.ceil(MAX_CLIENTS / 4));
    for (const [key] of oldest) windows.delete(key);
  }
}

/** Visible for tests. */
export function resetRateLimits() {
  windows.clear();
}

/**
 * Who is calling.
 *
 * `x-forwarded-for` is trusted here because the app is expected to sit behind a
 * proxy that sets it. Exposed directly to the internet it is caller-controlled
 * and so spoofable, which would make the limit per-header rather than per-client.
 */
export function clientKey(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') ?? 'unknown';
}

export function tooManyRequests(verdict) {
  const retryAfter = Math.max(1, Math.ceil((verdict.resetAt - Date.now()) / 1000));

  return Response.json(
    { error: `Too many requests. Try again in ${retryAfter}s.` },
    {
      status: 429,
      headers: {
        'retry-after': String(retryAfter),
        ...rateLimitHeaders(verdict),
      },
    },
  );
}

export function rateLimitHeaders(verdict) {
  return {
    'ratelimit-limit': String(verdict.limit),
    'ratelimit-remaining': String(verdict.remaining),
    'ratelimit-reset': String(Math.max(0, Math.ceil((verdict.resetAt - Date.now()) / 1000))),
  };
}
