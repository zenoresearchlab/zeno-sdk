"use client";
import { requestJson } from "../transport.js";
export function protocolJson(path, body) {
    return requestJson("/api/protocol/" + path, body);
}
export function shortHex(value) {
    return value ? value.slice(0, 8) + "…" + value.slice(-6) : "—";
}
