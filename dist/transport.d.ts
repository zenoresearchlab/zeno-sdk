/** Browser requests use the wallet session for the origin serving the ZENO API. */
export declare function requestJson<T>(path: string, payload?: unknown, signal?: AbortSignal): Promise<T>;
