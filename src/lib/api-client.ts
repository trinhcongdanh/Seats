export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; code: string; message: string };

/** POST JSON to our API and normalise success, API errors and network failures. */
export async function postJson<T>(url: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (res.ok) return { ok: true, data };
    return {
      ok: false,
      status: res.status,
      code: data?.error?.code ?? "unknown",
      message: data?.error?.message ?? "Something went wrong. Please try again.",
    };
  } catch {
    return { ok: false, status: 0, code: "network", message: "Couldn't reach the server. Check your connection and try again." };
  }
}
