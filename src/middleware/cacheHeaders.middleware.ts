import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';

/**
 * Public catalogue/config endpoints.
 *
 * `max-age` keeps the browser honest for short bursts, `s-maxage` lets the
 * Vercel CDN (and the frontend project's external-rewrite edge) answer repeat
 * requests without invoking this function again, and
 * `stale-while-revalidate` serves a stale copy while the CDN refreshes in the
 * background. These responses are identical for every visitor and never
 * contain user, payment, or session data.
 */
const PUBLIC_CACHE_PATHS: Array<{ test: RegExp; maxAge: number; sMaxAge: number; swr: number }> = [
  { test: /^\/api(?:\/v1)?\/subscriptions\/plans\/?$/, maxAge: 60, sMaxAge: 300, swr: 600 },
  { test: /^\/api(?:\/v1)?\/settings\/public\/?$/, maxAge: 60, sMaxAge: 300, swr: 600 },
  { test: /^\/api(?:\/v1)?\/tool\/status\/?$/, maxAge: 30, sMaxAge: 60, swr: 120 },
  { test: /^\/api(?:\/v1)?\/ds\/config\/?$/, maxAge: 30, sMaxAge: 60, swr: 120 },
  { test: /^\/api(?:\/v1)?\/predictions\/lobby\/?$/, maxAge: 30, sMaxAge: 60, swr: 120 },
  { test: /^\/api(?:\/v1)?\/payments\/currencies\/?$/, maxAge: 300, sMaxAge: 600, swr: 1200 }
];

function hasPrivateCredentials(req: Request): boolean {
  return Boolean(
    req.headers.authorization ||
    (req.headers.cookie && /(?:^|;\s*)(?:sloot_token|token|better-auth\.)/i.test(req.headers.cookie))
  );
}

/**
 * Explicit HTTP caching policy:
 * - Public catalogue/settings responses get short browser caching, shared CDN
 *   caching and ETag revalidation.
 * - Everything else under /api is private and must never be cached by shared
 *   proxies or the browser.
 */
export function apiCacheHeaders(req: Request, res: Response, next: NextFunction): void {
  const fullPath = req.originalUrl.split('?')[0];

  const publicPolicy = req.method === 'GET'
    ? PUBLIC_CACHE_PATHS.find((entry) => entry.test.test(fullPath))
    : undefined;

  if (!publicPolicy || hasPrivateCredentials(req)) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    return next();
  }

  const sharedPolicy = `public, s-maxage=${publicPolicy.sMaxAge}, stale-while-revalidate=${publicPolicy.swr}`;
  res.setHeader(
    'Cache-Control',
    `public, max-age=${publicPolicy.maxAge}, s-maxage=${publicPolicy.sMaxAge}, stale-while-revalidate=${publicPolicy.swr}`
  );
  // Vercel honors CDN-Cache-Control for the edge independently of the browser
  // TTL, so we can let the CDN cache longer without forcing stale browsers.
  res.setHeader('CDN-Cache-Control', sharedPolicy);
  res.setHeader('Vary', 'Accept-Encoding');

  const originalJson = res.json.bind(res);
  (res as any).json = (body: unknown) => {
    try {
      const serialized = JSON.stringify(body);
      const etag = `W/"${crypto.createHash('sha1').update(serialized).digest('base64url')}"`;
      res.setHeader('ETag', etag);

      const ifNoneMatch = req.headers['if-none-match'];
      if (ifNoneMatch && ifNoneMatch === etag) {
        res.status(304).end();
        return res;
      }
    } catch {
      // If serialization fails, let Express handle the response normally.
    }
    return originalJson(body);
  };

  next();
}
