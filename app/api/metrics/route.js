import { NextResponse } from 'next/server';
import { dataset, serviceNames } from '@/lib/dataset';
import { buildMetrics } from '@/lib/metrics';
import { parseQuery, BadRequest } from '@/lib/query';
import { clientKey, rateLimit, rateLimitHeaders, tooManyRequests } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const verdict = rateLimit(clientKey(request));
  if (!verdict.allowed) return tooManyRequests(verdict);

  const { rows } = await dataset();

  try {
    const query = parseQuery(request.nextUrl.searchParams, { services: serviceNames(rows) });
    return NextResponse.json(buildMetrics(rows, query), {
      headers: { 'cache-control': 'no-store', ...rateLimitHeaders(verdict) },
    });
  } catch (error) {
    if (error instanceof BadRequest) {
      return NextResponse.json(
        { error: error.message },
        { status: 400, headers: rateLimitHeaders(verdict) },
      );
    }
    // Anything else is a fault in this service, not in the request. Let it
    // reach the framework's handler so it is logged, and so the caller gets a
    // bare 500 rather than a stack trace.
    throw error;
  }
}
