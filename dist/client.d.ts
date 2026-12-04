import { executePreparedInputs } from "./engine/client.js";
import type { EngineExecution, EngineHistory, EngineOperation } from "./engine/types.js";
import type { Address, Deployment, GatewaySnapshot, Hex, Message, TransactionQuote } from "./gateway/types.js";
import type { EthereumProvider } from "./wallet.js";
type GatewayResponse = {
    message: Message;
} & Partial<TransactionQuote>;
type Session = {
    address: Address;
    chainId: number;
    expiresAt: number;
};
/** A same-origin browser client. Authentication is performed by the workspace wallet screen. */
export declare function connectProtocolClient(): Promise<{
    session: Session;
    assets: {
        snapshot: (options?: {
            signal?: AbortSignal;
            includeBalanceRef?: boolean;
        }) => Promise<import("./assets.js").AssetSnapshot>;
        prepare(state: import("./assets.js").AssetSnapshot, intent: import("./assets.js").AssetIntent): Promise<import("./assets.js").PreparedAsset>;
        quote: (id: Hex) => Promise<import("./assets.js").PreparedAsset>;
        resume: (id: Hex, submittedTx?: Hex) => Promise<import("./assets.js").AssetOperation>;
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
            operation: import("./assets.js").AssetOperation;
        }>;
        signSettlement(provider: EthereumProvider, state: import("./assets.js").AssetSnapshot, quote: TransactionQuote, operation: import("./assets.js").AssetOperation): Promise<`0x${string}`>;
        sign(provider: EthereumProvider, state: import("./assets.js").AssetSnapshot, quote: TransactionQuote, stage: "faucet" | "approve" | "request" | "cancel", op?: import("./assets.js").AssetOperation, reviewedAmount?: string): Promise<`0x${string}`>;
        wait(provider: EthereumProvider, hash: Hex): Promise<void>;
    };
    encrypt: (a: number, b: number, operation: EngineOperation) => Promise<{
        payloadId: string;
        commitment: string;
    }>;
    execute: typeof executePreparedInputs;
    decrypt: (execution: EngineExecution) => Promise<number>;
    history: () => Promise<EngineHistory>;
    gateway: () => Promise<GatewaySnapshot>;
    prepareMessage(payloadId: string, mode?: "compute" | "message", customReceiver?: Address): Promise<GatewayResponse>;
    signSource(prepared: GatewayResponse, provider: EthereumProvider): Promise<Hex>;
    resume: (id: string, submittedTx?: Hex) => Promise<GatewayResponse>;
    contracts: () => Promise<{
        deployments: Deployment[];
    }>;
    inspectContract: (address: Address, parameter?: string) => Promise<Record<string, unknown>>;
}>;
export {};
