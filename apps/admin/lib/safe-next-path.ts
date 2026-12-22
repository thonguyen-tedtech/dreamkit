/**
 * Returns `value` when it is a same-origin path (e.g. "/orders/"), otherwise
 * "/". Guards the `?next=` redirect after login against open redirects.
 */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/";
  }
  return value;
}
