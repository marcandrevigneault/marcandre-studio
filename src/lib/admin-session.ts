let pending: Promise<boolean> | undefined;
/** One session lookup per page, shared by the menu and the footer door. Never rejects. */
export function adminSession(): Promise<boolean> {
  return (pending ??= fetch('/api/auth/session', { cache: 'no-store' })
    .then(response => response.json())
    .then(data => data?.authenticated === true)
    .catch(() => false));
}
