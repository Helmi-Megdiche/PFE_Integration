const MAX_STRING_LEN = 400;

type LogLevel = 'log' | 'warn' | 'error';

function truncate(value: unknown): unknown {
  if (typeof value === 'string' && value.length > MAX_STRING_LEN) {
    return `${value.slice(0, MAX_STRING_LEN)}…(+${value.length - MAX_STRING_LEN} chars)`;
  }
  if (value && typeof value === 'object') {
    try {
      const json = JSON.stringify(value);
      if (json.length > MAX_STRING_LEN) {
        return `${json.slice(0, MAX_STRING_LEN)}…(+${json.length - MAX_STRING_LEN} chars)`;
      }
    } catch {
      return value;
    }
  }
  return value;
}

function emit(level: LogLevel, tag: string, message: string, data?: Record<string, unknown>): void {
  if (!__DEV__) {
    return;
  }
  const prefix = `[${tag}]`;
  if (data && Object.keys(data).length > 0) {
    const sanitized = Object.fromEntries(
      Object.entries(data).map(([key, value]) => [key, truncate(value)]),
    );
    console[level](prefix, message, sanitized);
    return;
  }
  console[level](prefix, message);
}

export const debugLog = {
  api: (message: string, data?: Record<string, unknown>) => emit('log', 'API', message, data),
  apiWarn: (message: string, data?: Record<string, unknown>) => emit('warn', 'API', message, data),
  apiError: (message: string, data?: Record<string, unknown>) => emit('error', 'API', message, data),
  pfe: (message: string, data?: Record<string, unknown>) => emit('log', 'PFE', message, data),
  pfeWarn: (message: string, data?: Record<string, unknown>) => emit('warn', 'PFE', message, data),
  pfeError: (message: string, data?: Record<string, unknown>) => emit('error', 'PFE', message, data),
  bridge: (message: string, data?: Record<string, unknown>) => emit('log', 'bridge', message, data),
  bridgeWarn: (message: string, data?: Record<string, unknown>) => emit('warn', 'bridge', message, data),
  bridgeError: (message: string, data?: Record<string, unknown>) => emit('error', 'bridge', message, data),
  auth: (message: string, data?: Record<string, unknown>) => emit('log', 'auth', message, data),
  authWarn: (message: string, data?: Record<string, unknown>) => emit('warn', 'auth', message, data),
};

/** Classify GrowSafe routes that proxy to the child device's local HTTP servers. */
export function classifyGrowSafeRoute(url?: string): string {
  if (!url) {
    return 'unknown';
  }
  const path = url.startsWith('/') ? url : `/${url}`;
  if (path.includes('/parents/apps/')) {
    return 'child-proxy:apps:8787';
  }
  if (path.includes('/timemanagment/')) {
    return 'child-proxy:usage:8080';
  }
  if (path.includes('/get-location/')) {
    return 'child-proxy:location:8888';
  }
  if (path.includes('/parents/get-all-children-locations/')) {
    return 'child-locations:db-cache';
  }
  return 'growsafe-direct';
}

/** PFE responses that mean "empty state", not a real failure — avoid LogBox errors. */
export function isExpectedPfeEmptyResponse(
  status?: number,
  url?: string,
  details?: unknown,
): boolean {
  if (!url || status !== 404) {
    return false;
  }

  const path = url.startsWith('/') ? url : `/${url}`;

  // Latest daily score — child may not have run the AI pipeline yet.
  if (/^\/scores\/[^/]+$/.test(path)) {
    return true;
  }

  const detailText =
    typeof details === 'string'
      ? details
      : details && typeof details === 'object'
        ? JSON.stringify(details)
        : '';

  if (detailText.includes('No scores found')) {
    return true;
  }

  return false;
}

export function childProxyDebugHint(
  routeKind: string,
  status?: number,
  details?: unknown,
): string | undefined {
  if (!routeKind.startsWith('child-proxy')) {
    return undefined;
  }
  if (status === 400) {
    const detailText = typeof details === 'string' ? details : JSON.stringify(details ?? '');
    if (detailText.includes('child_app_login') || detailText.includes('IP enfant invalide')) {
      return 'Child LAN IP missing — open child app on the phone (same Wi-Fi) and log in again.';
    }
    return 'Child IP missing in GrowSafe DB — open child app and log in again.';
  }
  if (status === 504) {
    return 'GrowSafe could not reach the child device — child app must be running on same Wi-Fi; verify enfant.ip.';
  }
  if (status === 404) {
    const detailText = typeof details === 'string' ? details : JSON.stringify(details ?? '');
    if (detailText.includes('apps-usage')) {
      return 'Port 8080 responded but /api/apps-usage missing — child build may be outdated or wrong service on :8080.';
    }
    if (detailText.includes('/api/apps')) {
      return 'Port 8787 responded with 404 — child apps server not running or wrong endpoint.';
    }
    if (detailText.includes('/api/location')) {
      return 'Port 8888 responded with 404 — child location server not running.';
    }
    return 'Child device responded but endpoint not found — check child app local servers.';
  }
  return undefined;
}

export function summarizeJwt(token: string | null | undefined): Record<string, unknown> | null {
  if (!token) {
    return null;
  }
  try {
    const part = token.split('.')[1];
    if (!part) {
      return { malformed: true };
    }
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as {
      idp?: number;
      idenf?: number;
      email?: string;
      exp?: number;
      role?: string;
      sub?: string;
    };
    return {
      role: payload.idenf != null ? 'child' : payload.idp != null ? 'parent' : payload.role,
      growsafeId: payload.idenf ?? payload.idp ?? payload.sub,
      email: payload.email,
      exp: payload.exp,
      expiresInSec: payload.exp ? payload.exp - Math.floor(Date.now() / 1000) : undefined,
    };
  } catch {
    return { malformed: true };
  }
}
