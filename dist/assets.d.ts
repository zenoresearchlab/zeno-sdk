import { type AssetKind, type AssetOperation, type AssetSnapshot, type PreparedAsset } from "./assets/types.js";
import type { EthereumProvider } from "./wallet.js";
import type { Address, Hex, TransactionQuote } from "./gateway/types.js";
export type { AssetAdmissionPolicy, AssetChain, AssetKind, AssetOperation, AssetSnapshot, AssetStatus, CustodyAccounting, PreparedAsset, } from "./assets/types.js";
export declare function isSettlementOperator(state: AssetSnapshot | null): boolean;
export declare function canCancelAssetRequest(state: AssetSnapshot | null, op: AssetOperation): boolean;
export declare function assetUnits(value: string): bigint;
export type AssetIntent = {
    kind: AssetKind;
    amount: string;
    recipient?: string;
};
export declare const assetClient: {
    snapshot: (options?: {
        signal?: AbortSignal;
        includeBalanceRef?: boolean;
    }) => Promise<AssetSnapshot>;
    prepare(state: AssetSnapshot, intent: AssetIntent): Promise<PreparedAsset>;
    quote: (id: Hex) => Promise<PreparedAsset>;
    resume: (id: Hex, submittedTx?: Hex) => Promise<AssetOperation>;
    reveal: () => Promise<{
        units: string;
        balanceRef: Hex;
        deployment: Hex;
    }>;
    details: (id: Hex) => Promise<{
        units: string;
    }>;
    grant: (id: Hex, reader: Address, purpose: string, expiresAt: number) => Promise<{
        ok: true;
    }>;
    revoke: (id: Hex, reader: Address) => Promise<{
        ok: true;
    }>;
    faucet: () => Promise<TransactionQuote>;
    cancel: (id: Hex) => Promise<TransactionQuote>;
    operatorQuote: (id: Hex) => Promise<{
        quote: TransactionQuote;
        operation: AssetOperation;
    }>;
    signSettlement(provider: EthereumProvider, state: AssetSnapshot, quote: TransactionQuote, operation: AssetOperation): Promise<`0x${string}`>;
    sign(provider: EthereumProvider, state: AssetSnapshot, quote: TransactionQuote, stage: "faucet" | "approve" | "request" | "cancel", op?: AssetOperation, reviewedAmount?: string): Promise<`0x${string}`>;
    wait(provider: EthereumProvider, hash: Hex): Promise<void>;
};
