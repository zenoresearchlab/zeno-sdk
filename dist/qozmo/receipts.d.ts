import { type Address, type Hash, type PublicClient } from "viem";
export type QozmoOperationReceiptRequest = {
    chainId: number;
    account: Address;
    transactionHash: Hash;
    userOpHash: Hash;
};
type UnverifiedReason = "invalid-receipt" | "noncanonical-block" | "outer-reverted" | "missing-event" | "ambiguous-event" | "invalid-event";
export type QozmoOperationReceipt = QozmoOperationReceiptRequest & {
    entryPoint: Address;
} & ({
    status: "not-found";
} | {
    status: "unverified";
    reason: UnverifiedReason;
} | {
    status: "succeeded" | "execution-reverted";
    blockNumber: bigint;
    blockHash: Hash;
    nonce: bigint;
    actualGasCost: bigint;
    actualGasUsed: bigint;
});
/** Reads canonical inclusion of one operation in a bundled transaction at observation time. */
export declare function inspectQozmoOperationReceipt(client: PublicClient, request: QozmoOperationReceiptRequest): Promise<QozmoOperationReceipt>;
export {};
