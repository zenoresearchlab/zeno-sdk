import { type Address, type Hex } from "viem";
declare const algorithm = "SLH-DSA-SHA2-256f";
export interface QozmoKeyProofExpectations {
    /** A SHA-256 public-key fingerprint obtained from a trusted source. */
    fingerprint?: Hex;
    address?: Address;
    chainId?: number;
}
export interface VerifiedQozmoKeyProof {
    version: 1;
    algorithm: typeof algorithm;
    publicKey: Hex;
    fingerprint: Hex;
    /** EVM address named by the SLH-DSA signer. */
    address: Address;
    chainId: number;
    createdAt: string;
    nonce: Hex;
}
/**
 * Verify a public JSON export from Qozmo Quantum Lab locally. The signed nonce
 * and timestamp originate with the signer. A saved proof can be replayed.
 */
export declare function verifyQozmoKeyProof(json: string, expected?: QozmoKeyProofExpectations): Promise<VerifiedQozmoKeyProof | null>;
export {};
