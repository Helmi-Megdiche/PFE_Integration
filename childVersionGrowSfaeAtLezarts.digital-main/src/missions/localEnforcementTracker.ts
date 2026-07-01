/** Tracks instant local "Screen Break" blocks shown over third-party apps. */

const LOCAL_ENFORCEMENT_WINDOW_MS = 10 * 60 * 1000;

const shownAtByPackage = new Map<string, number>();
let lastLocalEnforcementPackage: string | null = null;

export function markLocalEnforcementShown(attributionPackage: string): void {
  shownAtByPackage.set(attributionPackage, Date.now());
  lastLocalEnforcementPackage = attributionPackage;
}

export function getLastLocalEnforcementPackage(): string | null {
  return lastLocalEnforcementPackage;
}

export function wasLocalEnforcementShownRecently(attributionPackage: string): boolean {
  const shownAt = shownAtByPackage.get(attributionPackage);
  if (!shownAt) {
    return false;
  }
  if (Date.now() - shownAt > LOCAL_ENFORCEMENT_WINDOW_MS) {
    shownAtByPackage.delete(attributionPackage);
    return false;
  }
  return true;
}

export function clearLocalEnforcementForPackage(attributionPackage: string): void {
  shownAtByPackage.delete(attributionPackage);
}
