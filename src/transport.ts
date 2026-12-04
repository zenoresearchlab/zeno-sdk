/** Browser requests use the wallet session for the origin serving the ZENO API. */
export async function requestJson<T>(path: string, payload?: unknown, signal?: AbortSignal): Promise<T> {
  const init: RequestInit = { cache: "no-store", credentials: "same-origin", signal };
  if (payload !== undefined) {
    init.method = "POST";
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(payload);
  }
  const response = await fetch(path, init);
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data?.error === "string" ? data.error : `ZENO request failed (HTTP ${response.status}).`);
  return data as T;
}
