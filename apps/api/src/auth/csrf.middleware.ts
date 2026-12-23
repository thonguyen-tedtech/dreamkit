import type { NextFunction, Request, Response } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
export const CSRF_HEADER = 'x-requested-with';

/**
 * CSRF guard for cookie sessions. A write that relies on the session cookie
 * must also carry `X-Requested-With` (the web apps always send it). Browsers
 * attach cookies to cross-site form posts, but a cross-site page cannot add
 * custom headers without a CORS preflight this API never grants.
 * Requests authenticated with an `Authorization` header are not affected.
 */
export function csrfGuard(cookieName: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const cookies = req.cookies as Record<string, string> | undefined;
    if (
      SAFE_METHODS.has(req.method) ||
      !cookies?.[cookieName] ||
      req.headers.authorization ||
      req.headers[CSRF_HEADER]
    ) {
      next();
      return;
    }

    res.status(403).json({
      statusCode: 403,
      error: 'Forbidden',
      message: 'Missing X-Requested-With header',
    });
  };
}
