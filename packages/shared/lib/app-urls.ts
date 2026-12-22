/**
 * Public origins of the two frontends. The storefront (web) and the admin
 * dashboard are separate Next.js apps, so cross-app links must be absolute.
 * Both values are inlined at build time (NEXT_PUBLIC_*).
 */
export const WEB_URL = trimTrailingSlash(
  process.env.NEXT_PUBLIC_WEB_URL ?? "http://localhost:13000",
);

export const ADMIN_URL = trimTrailingSlash(
  process.env.NEXT_PUBLIC_ADMIN_URL ?? "http://localhost:13001",
);

export function webUrl(path = "/"): string {
  return `${WEB_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function adminUrl(path = "/"): string {
  return `${ADMIN_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

function trimTrailingSlash(value: string): string {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}
