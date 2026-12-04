export type AssetPublicContext = {
    id: string;
    ingressKey: JsonWebKey;
};
export declare const MAX_ASSET_UNITS: bigint;
/** Seals an integer to the admission service, bound to the wallet's exact request. */
export declare function encryptAssetUnits(context: AssetPublicContext, units: bigint, binding: string): Promise<string>;
