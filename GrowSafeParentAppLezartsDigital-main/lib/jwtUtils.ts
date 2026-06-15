/** Decode JWT exp without verification (client-side staleness hint only). */
export function isJwtExpired(token: string): boolean {
  try {
    const part = token.split('.')[1];
    if (!part) {
      return true;
    }
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    if (!payload.exp) {
      return false;
    }
    return payload.exp * 1000 < Date.now();
  } catch {
    return true;
  }
}
