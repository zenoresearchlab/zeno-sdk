import assert from "node:assert/strict";
import { test } from "node:test";
import { getAddress, maxUint256, zeroAddress } from "viem";
import { createNativePaymentUri, parseNativePaymentUri } from "../dist/wallet/payments.js";

const recipient = "0x52908400098527886e0f7030069857d2e4169ee7";
const checkedAddress = getAddress(recipient);

test("native payment URIs round-trip the selected chain, recipient and exact integer amount", () => {
  for (const chainId of [1, 46630, 987654321, Number.MAX_SAFE_INTEGER]) {
    for (const amountBaseUnits of [1n, 1000000000000000001n, maxUint256]) {
      const uri = createNativePaymentUri({ chainId, recipient, amountBaseUnits });
      assert.equal(uri, `ethereum:${checkedAddress}@${chainId}?value=${amountBaseUnits}`);
      assert.deepEqual(parseNativePaymentUri(uri), { chainId, recipient: checkedAddress, amountBaseUnits });
    }
  }
});

test("parses the optional pay prefix and exact ERC-681 scientific notation", () => {
  for (const [encoded, amount] of [["2.014e18", 2014000000000000000n], [".01E2", 1n], ["+9100e0", 9100n],
    ["0.000000000000000001e18", 1n], ["001.25e2", 125n]]) {
    const value = parseNativePaymentUri(`ethereum:pay-${recipient}@424242?value=${encoded}`);
    assert.equal(value.amountBaseUnits, amount);
    assert.equal(createNativePaymentUri(value), `ethereum:${checkedAddress}@424242?value=${amount}`);
  }
});

test("native parser rejects ambiguous, unsupported and out-of-range requests", () => {
  const start = `ethereum:${recipient}@1`;
  for (const uri of [
    `ethereum:${recipient}?value=1`, `ethereum:${recipient}@0?value=1`, `ethereum:${recipient}@9007199254740992?value=1`,
    `ethereum:${zeroAddress}@1?value=1`, "ethereum:example.eth@1?value=1", start, start + "/transfer?value=5",
    start + "?value=12&gasPrice=3", start + "?value=1&value=2", start + "?value=1#payment",
    ...["", "0", "-3", "1.23", "2.34e1", "12e-2", "1e", "0x20", " 10", "1e99999999",
      (maxUint256 + 1n).toString(), "1".repeat(800)].map(number => start + "?value=" + number),
  ]) assert.throws(() => parseNativePaymentUri(uri), { name: "Error" });
});

test("builder checks runtime inputs and never drops contract call fields", () => {
  const payment = { chainId: 78787, recipient, amountBaseUnits: 17n };
  for (const changes of [
    { chainId: 0 }, { chainId: 3.5 }, { chainId: "78787" }, { amountBaseUnits: 1.5 },
    { amountBaseUnits: -1n }, { amountBaseUnits: 0n }, { amountBaseUnits: maxUint256 + 1n },
    { recipient: zeroAddress }, { recipient: "0x52908400098527886e0F7030069857D2E4169EE7" }, { data: "0xab" },
  ]) assert.throws(() => createNativePaymentUri({ ...payment, ...changes }), { name: "Error" });
});
