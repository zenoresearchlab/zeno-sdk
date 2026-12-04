import { type Address, type Hex } from "viem";
import type { AssetChain } from "./types.js";
type Endpoints = {
    token: Address;
    canonical: Address;
    satellite: Address | null;
};
export declare function assetChainProfile(chain: number): {
    readonly chain: 31337;
    readonly canonicalChain: 31337;
    readonly bridgeChain: 31338;
} | {
    readonly chain: 31338;
    readonly canonicalChain: 31337;
    readonly bridgeChain: 31337;
} | {
    readonly chain: 4663 | 46630;
    readonly canonicalChain: 4663 | 46630;
    readonly bridgeChain: null;
} | null;
/** Mirrors ConfidentialAssetEndpoint's request hash for wallet previews and relay verification. */
export declare function computeAssetRequestId(assets: Endpoints, chain: AssetChain, owner: Address, kind: number, recipient: Address, nonce: Hex, cipher: Hex, publicAmount: bigint): `0x${string}`;
export {};
