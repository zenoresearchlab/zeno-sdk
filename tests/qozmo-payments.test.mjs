import assert from "node:assert/strict";
import test from "node:test";
import { formatEther, getAddress, maxUint256, zeroAddress } from "viem";
import { createQozmoPaymentRequest, qozmoPaymentLink, qozmoPaymentUri } from "../dist/qozmo/payments.js";

const recipient = "0x52908400098527886e0f7030069857d2e4169ee7";
const defaults = { recipient, chainId: 46630, amount: "0.001" };
const trustedOrigin = "https://wallet.example";
const day = 86_400_000;

test("Qozmo payment link round-trips the published v1 schema, checksum and Unicode label", () => {
  const invoice = createQozmoPaymentRequest({
    ...defaults, label: "☕ / desk #3 & me", id: "12815fbc-b764-4020-9284-f3e14904f801",
    createdAt: "2026-01-01T09:00:00.000Z", expiresAt: "2026-01-02T09:00:00.000Z",
  });
  const link = new URL(qozmoPaymentLink(invoice, trustedOrigin));
  assert.equal(link.origin, trustedOrigin);
  assert.equal(link.pathname, "/dashboard/");
  assert.equal(link.hash, "#payments");
  assert.deepEqual([...link.searchParams.keys()], ["payment"]);
  assert.deepEqual(JSON.parse(link.searchParams.get("payment")), {
    version: 1, id: "12815fbc-b764-4020-9284-f3e14904f801", chainId: 46630,
    recipient: getAddress(recipient), label: "☕ / desk #3 & me", amount: "0.001",
    createdAt: "2026-01-01T09:00:00.000Z", expiresAt: "2026-01-02T09:00:00.000Z",
  });
});

test("native payment URIs encode integer base units exactly on every supported chain", () => {
  for (const chainId of [1, 10, 137, 4663, 46630, 8453, 42161, 11155111, 84532]) {
    const request = createQozmoPaymentRequest({ ...defaults, chainId, amount: "1.000000000000000001" });
    assert.equal(qozmoPaymentUri(request), `ethereum:${getAddress(recipient)}@${chainId}?value=1000000000000000001`);
  }
  const upper = createQozmoPaymentRequest({ ...defaults, amount: formatEther(maxUint256) });
  assert.ok(qozmoPaymentUri(upper).endsWith("value=" + maxUint256));
});

test("automatic UUIDs and the 24-hour validity window work without a wallet session", () => {
  const before = Date.now();
  const one = createQozmoPaymentRequest(defaults);
  const two = createQozmoPaymentRequest(defaults);
  assert.match(one.id, /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
  assert.notEqual(one.id, two.id);
  assert.equal(one.label, "");
  assert.ok(Date.parse(one.createdAt) >= before && Date.parse(one.createdAt) <= Date.now());
  assert.equal(Date.parse(one.expiresAt) - Date.parse(one.createdAt), day);
  assert.ok(Object.isFrozen(one));
});

test("invalid amounts, asset types, networks, addresses, timestamps and invoice shapes fail closed", () => {
  for (const amount of [0, 1n, "0.000", "-2", "01", "1e4", " 1", "0.0000000000000000001", formatEther(maxUint256 + 1n)])
    assert.throws(() => createQozmoPaymentRequest({ ...defaults, amount }));
  for (const extra of [
    { chainId: undefined }, { chainId: "46630" }, { chainId: 31337 }, { recipient: zeroAddress },
    { recipient: "0x52908400098527886e0F7030069857D2E4169EE7" }, { token: {} }, { version: 2 },
    { id: "wrong" }, { label: "line\nbreak" }, { label: "x".repeat(101) },
    { createdAt: "2026-01-01" }, { expiresAt: "invalid" },
    { createdAt: "2026-01-01T00:00:00.000Z", expiresAt: "2026-01-01T00:00:00.000Z" },
    { createdAt: "2026-01-01T00:00:00.000Z", expiresAt: "2026-02-01T00:00:00.000Z" },
  ]) assert.throws(() => createQozmoPaymentRequest({ ...defaults, ...extra }));
  const valid = createQozmoPaymentRequest(defaults);
  for (const extra of [{ token: { symbol: "USDC" } }, { version: 2 }, { id: null }, { chainId: -1 }, { amount: "0" }]) {
    assert.throws(() => qozmoPaymentUri({ ...valid, ...extra }));
    assert.throws(() => qozmoPaymentLink({ ...valid, ...extra }, trustedOrigin));
  }
});

test("ERC-681 links cannot discard the validity of an expired or future invoice", () => {
  for (const delta of [-2 * day, day]) {
    const createdAt = new Date(Date.now() + delta).toISOString();
    const request = createQozmoPaymentRequest({ ...defaults, createdAt });
    assert.throws(() => qozmoPaymentUri(request), /validity/);
  }
});

test("wallet links require a caller-selected HTTPS origin, with a loopback development exception", () => {
  const invoice = createQozmoPaymentRequest(defaults);
  for (const origin of ["http://localhost:3000", "http://127.0.0.1", "http://[::1]:3000", trustedOrigin + "/"])
    assert.equal(new URL(qozmoPaymentLink(invoice, origin)).origin, new URL(origin).origin);
  for (const origin of ["http://wallet.example", "http://localhost.evil.example", "//evil.example", "data:text/html,",
    "javascript:alert(1)", "https://user:pw@wallet.example", "https://wallet.example/pay/", "https://wallet.example/?",
    "https://wallet.example/#payments", "https://wallet.example/a/..", "https:wallet.example", "chrome-extension://example"])
    assert.throws(() => qozmoPaymentLink(invoice, origin));
});
