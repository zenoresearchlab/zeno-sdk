"use client";
import { requestJson } from "../transport.js";

export function protocolJson<T>(path: "gateway" | "contracts", body?: unknown): Promise<T> {
  return requestJson<T>("/api/protocol/" + path, body);
}
export function shortHex(value: string | null) {
  return value ? value.slice(0, 8) + "…" + value.slice(-6) : "—";
}
