import type { NextFunction, Request, Response } from 'express';
import { csrfGuard } from './csrf.middleware';

describe('csrfGuard', () => {
  const guard = csrfGuard('access_token');

  function run(req: Partial<Request>) {
    const next = jest.fn() as NextFunction;
    const status = jest.fn().mockReturnValue({ json: jest.fn() });
    const res = { status } as unknown as Response;
    guard({ headers: {}, cookies: {}, ...req } as Request, res, next);
    return { next, status };
  }

  it('blocks a cookie-authenticated write without the header', () => {
    const { next, status } = run({
      method: 'POST',
      cookies: { access_token: 'jwt' },
    });
    expect(next).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(403);
  });

  it.each<[string, Partial<Request>]>([
    ['a read', { method: 'GET', cookies: { access_token: 'jwt' } }],
    ['a write without a session cookie', { method: 'POST' }],
    [
      'a write with the header',
      {
        method: 'DELETE',
        cookies: { access_token: 'jwt' },
        headers: { 'x-requested-with': 'dreamkit' },
      },
    ],
    [
      'a bearer-authenticated write',
      {
        method: 'PATCH',
        cookies: { access_token: 'jwt' },
        headers: { authorization: 'Bearer jwt' },
      },
    ],
  ])('lets through %s', (_label, req) => {
    expect(run(req).next).toHaveBeenCalled();
  });
});
