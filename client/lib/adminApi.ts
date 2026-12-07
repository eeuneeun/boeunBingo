export type Res<T> = { ok: true; data: T } | { ok: false; error: string };

export async function adminApi<T>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<Res<T>> {
  try {
    const r = await fetch(`/api${path}`, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await r.json().catch(() => null);
    if (!r.ok) {
      const m = json?.message;
      return {
        ok: false,
        error:
          (Array.isArray(m) ? m.join(', ') : m) ??
          `요청에 실패했습니다. (${r.status})`,
      };
    }
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, error: '서버에 연결할 수 없습니다.' };
  }
}
