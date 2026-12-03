import { NextResponse } from 'next/server';
import { dataset, describe } from '@/lib/dataset';
import { clientKey, rateLimit, rateLimitHeaders, tooManyRequests } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const verdict = rateLimit(clientKey(request));
  if (!verdict.allowed) return tooManyRequests(verdict);

  return NextResponse.json(describe(await dataset()), {
    headers: { 'cache-control': 'no-store', ...rateLimitHeaders(verdict) },
  });
}
