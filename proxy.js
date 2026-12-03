import { NextResponse } from 'next/server';

/**
 * Content-Security-Policy, with a per-request nonce.
 *
 * A nonce rather than a hash because Next streams the page's data to the
 * browser in inline <script> tags it writes itself; it stamps them with the
 * nonce from this header, which is what lets `script-src` stay free of
 * 'unsafe-inline'. The other headers are fixed and set in next.config.mjs.
 *
 * `style-src` does allow inline: Tailwind ships a stylesheet, but Framer Motion
 * animates through inline style attributes, so the alternative is no animation.
 * An injected style cannot execute, which is why this is the one left open.
 *
 * `'unsafe-eval'` is added in development and only there: React uses `eval` to
 * rebuild server stack traces in the browser, so without it `next dev` opens on
 * a CSP error instead of the page. Neither React nor Next uses `eval` in a
 * production build, so the shipped policy does not carry it.
 *
 * Named `proxy` rather than `middleware`: Next.js renamed the convention, and
 * the old filename now builds with a deprecation warning.
 */
export function proxy(request) {
  const nonce = crypto.randomUUID().replaceAll('-', '');
  const development = process.env.NODE_ENV === 'development';

  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join('; ');

  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);

  const response = NextResponse.next({ request: { headers } });
  response.headers.set('content-security-policy', csp);
  return response;
}

export const config = {
  // Static assets are served with their own content type and need no policy.
  matcher: [{ source: '/((?!_next/static|_next/image|favicon.ico).*)' }],
};
