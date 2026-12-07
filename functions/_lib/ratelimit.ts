// A light per-visitor limit (per Cloudflare isolate, so best-effort) to stop one
// person or bot from burning the paid search budget. The hard cost ceiling is
// the daily cap in search.ts plus the quota you set in Google Cloud.

const buckets = new Map<string, { count: number; reset: number }>();

export function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const b = buckets.get(key);
  if (!b || now > b.reset) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    if (buckets.size > 5000) for (const [k, v] of buckets) if (now > v.reset) buckets.delete(k);
    return true;
  }
  if (b.count >= limit) return false;
  b.count += 1;
  return true;
}
