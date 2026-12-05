import { type Address, type Hash, type PublicClient } from "viem";
export type UserOperationReceiptRequest = {
    chainId: number;
    account: Address;
    transactionHash: Hash;
    userOpHash: Hash;
    /** Trusted v0.7-compatible EntryPoint from the application's chain configuration. */
    entryPoint?: Address;
};
type UnverifiedReason = "invalid-receipt" | "noncanonical-block" | "outer-reverted" | "missing-event" | "ambiguous-event" | "invalid-event";
export type UserOperationReceipt = UserOperationReceiptRequest & {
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
export declare function inspectUserOperationReceipt(client: PublicClient, request: UserOperationReceiptRequest): Promise<UserOperationReceipt>;
export {};
