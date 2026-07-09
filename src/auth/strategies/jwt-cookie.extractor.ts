import { Request } from 'express';

export function createJwtCookieExtractor(cookieName: string) {
  return (request: Request): string | null => {
    const cookies = request.cookies as Record<string, string> | undefined;
    const token = cookies?.[cookieName];
    return typeof token === 'string' ? token : null;
  };
}
