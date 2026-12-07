const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://bmlttswtxkxwrritobzt.supabase.co';
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const BOT_FUNCTION = import.meta.env.VITE_BOT_FUNCTION || 'Sharp-bot';

let unauthorizedHandler: (() => void) | null = null;
export function registerUnauthorizedHandler(fn: () => void) {
  unauthorizedHandler = fn;
}

export class ApiHttpError extends Error {
  readonly isHttpError = true;
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  if (!err || typeof err !== 'object') return false;
  if ('isHttpError' in err && (err as { isHttpError?: boolean }).isHttpError) return false;
  const e = err as { name?: string; message?: string };
  if (e.name === 'AbortError') return true;
  return /Failed to fetch|NetworkError|Load failed|fetch/i.test(String(e.message ?? ''));
}

export function makeIdemKey(prefix = 'doc'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

export async function callRpc<T = Record<string, unknown>>(
  fnName: string,
  params: Record<string, unknown> = {},
  timeoutMs = 15_000
): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
      body: JSON.stringify(params),
    });

    const text = await res.text();
    let data: Record<string, unknown> = {};
    try {
      data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      throw new ApiHttpError(`HTTP_${res.status}`, res.status);
    }

    const isLoginFn = fnName === 'rpc_login' || fnName === 'rpc_login_email';
    if (
      !isLoginFn &&
      (res.status === 401 ||
        (data.success === false && /UNAUTHORIZED|INVALID_TOKEN|SESSION_EXPIRED/i.test(String(data.error ?? ''))))
    ) {
      unauthorizedHandler?.();
      throw new ApiHttpError('UNAUTHORIZED', 401);
    }

    if (!res.ok) {
      throw new ApiHttpError(String(data.message || data.error || `HTTP_${res.status}`), res.status);
    }
    return data as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function callBot<T = Record<string, unknown>>(
  token: string,
  payload: Record<string, unknown>,
  timeoutMs = 20_000
): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/${BOT_FUNCTION}`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'x-session-token': token,
      },
      body: JSON.stringify({ ...payload, token, function_name: BOT_FUNCTION }),
    });
    if (res.status === 401) {
      unauthorizedHandler?.();
      return { success: false, error: 'UNAUTHORIZED' } as T;
    }
    const text = await res.text();
    return (text ? JSON.parse(text) : { success: res.ok }) as T;
  } finally {
    clearTimeout(timer);
  }
}
