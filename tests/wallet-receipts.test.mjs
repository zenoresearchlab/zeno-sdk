import assert from "node:assert/strict";
import test from "node:test";
import {
  createPublicClient, custom, encodeAbiParameters, encodeEventTopics, parseAbi, zeroAddress,
} from "viem";
import { entryPoint07Address } from "viem/account-abstraction";
import { inspectUserOperationReceipt } from "../dist/wallet/receipts.js";

const hex32 = byte => "0x" + byte.repeat(32);
const request = { chainId: 31337, account: "0x1111111111111111111111111111111111111111",
  transactionHash: hex32("ab"), userOpHash: hex32("cd") };
const blockHash = hex32("ef");
const operation = parseAbi(["event UserOperationEvent(bytes32 indexed userOpHash, address indexed sender, address indexed paymaster, uint256 nonce, bool success, uint256 actualGasCost, uint256 actualGasUsed)"]);
function event({ hash = request.userOpHash, success = true, sender = request.account } = {}) {
  return { address: entryPoint07Address,
    topics: encodeEventTopics({ abi: operation, eventName: "UserOperationEvent", args: { userOpHash: hash, sender, paymaster: zeroAddress } }),
    data: encodeAbiParameters([{ type: "uint256" }, { type: "bool" }, { type: "uint256" }, { type: "uint256" }], [9n, success, 10n ** 22n, 73000n]),
    blockHash, blockNumber: "0x17", transactionIndex: "0x0", logIndex: "0x2", transactionHash: request.transactionHash, removed: false };
}
const receipt = (logs = [event()]) => ({ blockHash, blockNumber: "0x17", transactionHash: request.transactionHash,
  status: "0x1", logs, transactionIndex: "0x0", cumulativeGasUsed: "0x1", gasUsed: "0x1" });
function fixture({ chainId = "0x7a69", chain, result = receipt(), block = { number: "0x17", hash: blockHash } } = {}) {
  const methods = [];
  const client = createPublicClient({ chain, transport: custom({ request: async ({ method, params }) => {
    methods.push(method);
    if (method === "eth_chainId") return chainId;
    if (method === "eth_getTransactionReceipt") {
      assert.deepEqual(params, [request.transactionHash]);
      if (result instanceof Error) throw result;
      return result;
    }
    assert.equal(method, "eth_getBlockByNumber");
    assert.equal(params[0], "0x17");
    return block;
  } }, { retryCount: 0 }) });
  return { client, methods };
}

test("isolates a bundled user operation and reports the inner execution and exact gas amounts", async () => {
  for (const success of [true, false]) {
    const bundled = event({ success });
    if (!success) delete bundled.removed;
    const { client, methods } = fixture({ result: receipt([event({ hash: hex32("aa") }), bundled]) });
    const observation = await inspectUserOperationReceipt(client, request);
    assert.deepEqual(observation, { ...request, entryPoint: entryPoint07Address,
      status: success ? "succeeded" : "execution-reverted",
      nonce: 9n, actualGasCost: 10n ** 22n, actualGasUsed: 73000n, blockNumber: 23n, blockHash });
    assert.deepEqual(methods, ["eth_chainId", "eth_getTransactionReceipt", "eth_getBlockByNumber"]);
  }
});

test("canonical outer receipt, emitting EntryPoint, sender, and operation hash must all match", async () => {
  const valid = event();
  const checks = [
    [{ result: { ...receipt(), transactionHash: hex32("aa") } }, "invalid-receipt"],
    [{ block: { number: "0x17", hash: hex32("aa") } }, "noncanonical-block"],
    [{ result: { ...receipt(), status: "0x0" } }, "outer-reverted"],
    [{ result: receipt([]) }, "missing-event"],
    [{ result: receipt([{ ...valid, address: request.account }]) }, "missing-event"],
    [{ result: receipt([event({ hash: hex32("aa") })]) }, "missing-event"],
    [{ result: receipt([event({ sender: entryPoint07Address })]) }, "invalid-event"],
    [{ result: receipt([valid, valid]) }, "ambiguous-event"],
    ...[{ removed: true }, { transactionIndex: "0x3" }, { blockNumber: "0x18" }, { blockHash: hex32("aa") }, { transactionHash: hex32("aa") },
      { topics: [...valid.topics, hex32("ff")] }, { topics: [...valid.topics.slice(0, 3), hex32("ff")] },
      { data: "0x" }, { data: valid.data + "00" }].map(change =>
      [{ result: receipt([{ ...valid, ...change }]) }, "invalid-event"]),
  ];
  for (const [setup, reason] of checks) {
    const observation = await inspectUserOperationReceipt(fixture(setup).client, request);
    assert.equal(observation.status, "unverified");
    assert.equal(observation.reason, reason);
  }
});

test("binds receipt verification to the configured EntryPoint", async () => {
  const entryPoint = "0x2222222222222222222222222222222222222222";
  const customEvent = { ...event(), address: entryPoint };
  const failingDecoy = event({ success: false });
  const bundle = receipt([failingDecoy, customEvent]);
  const configured = await inspectUserOperationReceipt(fixture({ result: bundle }).client, { ...request, entryPoint });
  assert.equal(configured.entryPoint, entryPoint);
  assert.equal(configured.status, "succeeded");

  const defaultResult = await inspectUserOperationReceipt(fixture({ result: bundle }).client, request);
  assert.equal(defaultResult.status, "execution-reverted");
  const wrongEmitter = await inspectUserOperationReceipt(fixture().client, { ...request, entryPoint });
  assert.equal(wrongEmitter.status, "unverified");
  assert.equal(wrongEmitter.reason, "missing-event");

  const { client, methods } = fixture();
  for (const invalid of [zeroAddress, "0xbad", null]) {
    await assert.rejects(inspectUserOperationReceipt(client, { ...request, entryPoint: invalid }), /Invalid EntryPoint/);
  }
  assert.deepEqual(methods, []);
});

test("distinguishes missing receipts, wrong networks, invalid intent and unavailable RPC", async () => {
  const missing = fixture({ result: null });
  assert.equal((await inspectUserOperationReceipt(missing.client, request)).status, "not-found");
  assert.deepEqual(missing.methods, ["eth_chainId", "eth_getTransactionReceipt"]);
  for (const setup of [{ chainId: "0x1" }, { chain: { id: 1 } }]) {
    const { client, methods } = fixture(setup);
    await assert.rejects(inspectUserOperationReceipt(client, request), /chain ID/);
    assert.deepEqual(methods, ["eth_chainId"]);
  }
  const badInput = fixture();
  await assert.rejects(inspectUserOperationReceipt(badInput.client, { ...request, account: zeroAddress }), /Invalid/);
  await assert.rejects(inspectUserOperationReceipt(badInput.client, { ...request, userOpHash: "0x" }), /Invalid/);
  assert.deepEqual(badInput.methods, []);
  await assert.rejects(inspectUserOperationReceipt(fixture({ result: new Error("private upstream detail") }).client, request),
    { message: "Could not read the transaction receipt." });
});
