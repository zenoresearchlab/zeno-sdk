import {
  decodeEventLog, getAddress, isAddress, isHash, parseAbiItem, toEventSelector,
  TransactionReceiptNotFoundError, zeroAddress,
  type Address, type Hash, type PublicClient,
} from "viem";
import { entryPoint07Address } from "viem/account-abstraction";

export type UserOperationReceiptRequest = {
  chainId: number;
  account: Address;
  transactionHash: Hash;
  userOpHash: Hash;
  /** Trusted v0.7-compatible EntryPoint from the application's chain configuration. */
  entryPoint?: Address;
};

type UnverifiedReason =
  | "invalid-receipt" | "noncanonical-block" | "outer-reverted"
  | "missing-event" | "ambiguous-event" | "invalid-event";

export type UserOperationReceipt = UserOperationReceiptRequest & { entryPoint: Address } & (
  | { status: "not-found" }
  | { status: "unverified"; reason: UnverifiedReason }
  | { status: "succeeded" | "execution-reverted"; blockNumber: bigint; blockHash: Hash;
      nonce: bigint; actualGasCost: bigint; actualGasUsed: bigint }
);

const operationEvent = parseAbiItem("event UserOperationEvent(bytes32 indexed userOpHash, address indexed sender, address indexed paymaster, uint256 nonce, bool success, uint256 actualGasCost, uint256 actualGasUsed)");
const operationSelector = toEventSelector(operationEvent);
const addressTopic = /^0x0{24}[0-9a-f]{40}$/i;

/** Reads canonical inclusion of one operation in a bundled transaction at observation time. */
export async function inspectUserOperationReceipt(
  client: PublicClient, request: UserOperationReceiptRequest,
): Promise<UserOperationReceipt> {
  if (!Number.isSafeInteger(request.chainId) || request.chainId < 1 ||
      !isAddress(request.account) || request.account.toLowerCase() === zeroAddress ||
      !isHash(request.transactionHash) || !isHash(request.userOpHash)) {
    throw new Error("Invalid account, chain ID, or operation receipt hash.");
  }
  const { chainId, transactionHash, userOpHash, entryPoint = entryPoint07Address } = request;
  if (!isAddress(entryPoint) || entryPoint === zeroAddress) throw new Error("Invalid EntryPoint address.");
  const account = getAddress(request.account);
  const identity = { chainId, transactionHash, userOpHash, account, entryPoint: getAddress(entryPoint) };
  const unverified = (reason: UnverifiedReason): UserOperationReceipt =>
    ({ ...identity, status: "unverified", reason });

  const network = await client.getChainId().catch(() => { throw new Error("Could not read the RPC chain ID."); });
  if (network !== chainId || (client.chain && client.chain.id !== chainId)) {
    throw new Error("The RPC network does not match the requested chain ID.");
  }
  let receipt;
  try {
    receipt = await client.getTransactionReceipt({ hash: transactionHash });
  } catch (error) {
    if (error instanceof TransactionReceiptNotFoundError) return { ...identity, status: "not-found" };
    throw new Error("Could not read the transaction receipt.");
  }
  const { blockHash, blockNumber } = receipt;
  if (receipt.transactionHash?.toLowerCase() !== transactionHash.toLowerCase() ||
      typeof blockNumber !== "bigint" || blockNumber < BigInt(0) || !isHash(blockHash) || !Array.isArray(receipt.logs)) {
    return unverified("invalid-receipt");
  }
  const block = await client.getBlock({ blockNumber }).catch(() => { throw new Error("Could not read the receipt block."); });
  if (block.number !== blockNumber || block.hash?.toLowerCase() !== blockHash.toLowerCase()) {
    return unverified("noncanonical-block");
  }
  if (receipt.status === "reverted") return unverified("outer-reverted");
  if (receipt.status !== "success") return unverified("invalid-receipt");

  const events = receipt.logs.filter(log =>
    log.address?.toLowerCase() === entryPoint.toLowerCase() &&
    log.topics?.[0]?.toLowerCase() === operationSelector &&
    log.topics[1]?.toLowerCase() === userOpHash.toLowerCase());
  if (events.length === 0) return unverified("missing-event");
  if (events.length > 1) return unverified("ambiguous-event");
  const [log] = events;
  // Some receipt APIs only include the removed flag on subscription logs.
  if ((log.removed !== undefined && log.removed !== false) ||
      log.transactionHash?.toLowerCase() !== transactionHash.toLowerCase() ||
      log.transactionIndex !== receipt.transactionIndex ||
      log.blockNumber !== blockNumber || log.blockHash?.toLowerCase() !== blockHash.toLowerCase() ||
      log.topics.length !== 4 || !addressTopic.test(log.topics[2] ?? "") ||
      !addressTopic.test(log.topics[3] ?? "") || !/^0x[0-9a-f]{256}$/i.test(log.data)) {
    return unverified("invalid-event");
  }
  try {
    const { args } = decodeEventLog({ abi: [operationEvent], data: log.data, topics: log.topics, strict: true });
    if (args.sender.toLowerCase() !== account.toLowerCase()) return unverified("invalid-event");
    return { ...identity, status: args.success ? "succeeded" : "execution-reverted", blockNumber, blockHash,
      nonce: args.nonce, actualGasCost: args.actualGasCost, actualGasUsed: args.actualGasUsed };
  } catch {
    return unverified("invalid-event");
  }
}
