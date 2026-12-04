import type { AssetAdmissionPolicy, AssetKind } from "./types.js";
export declare function checkAssetAdmission(policy: AssetAdmissionPolicy, kind: AssetKind, canonical: boolean, sameRecipient: boolean, publicUnits: bigint): void;
