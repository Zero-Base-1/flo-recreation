const CORE_API_URL = process.env.EXPO_PUBLIC_CORE_API_URL ?? 'http://localhost:8000';
const RELAY_URL = process.env.EXPO_PUBLIC_RELAY_URL ?? 'http://localhost:8001';

export async function apiRequest<T>(
  path: string,
  options?: {
    method?: 'GET' | 'POST';
    body?: Record<string, unknown>;
    anonymousMode?: boolean;
  }
): Promise<T> {
  const method = options?.method ?? 'GET';
  const anonymousMode = options?.anonymousMode ?? true;

  if (anonymousMode) {
    // Route through OHTTP-style privacy relay so IP/headers are stripped
    const relayResp = await fetch(`${RELAY_URL}/ohttp/gateway`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        method,
        path,
        body: options?.body ?? null,
      }),
    });
    if (!relayResp.ok) {
      throw new Error(`Relay error ${relayResp.status}`);
    }
    const wrapped = (await relayResp.json()) as { status_code: number; data: T };
    if (wrapped.status_code >= 400) {
      throw new Error(`API error ${wrapped.status_code}`);
    }
    return wrapped.data;
  }

  const resp = await fetch(`${CORE_API_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: options?.body ? JSON.stringify(options.body) : undefined,
  });
  if (!resp.ok) {
    throw new Error(`API error ${resp.status}`);
  }
  return (await resp.json()) as T;
}
