export type QuantumSignatureAlgorithm = "ML-DSA-65" | "SLH-DSA-SHA2-256f";
export interface QuantumSignatureInput {
    algorithm: QuantumSignatureAlgorithm;
    /** Trusted raw public key of the expected signer. */
    publicKey: Uint8Array;
    /** Exact bytes signed by the wallet. */
    message: Uint8Array;
    signature: Uint8Array;
    /** Application- and purpose-specific bytes. Both parties must use the same context. */
    context: Uint8Array;
}
export interface QuantumSigner {
    readonly algorithm: QuantumSignatureAlgorithm;
    /** An independent copy that can be exported or registered with a verifier. */
    readonly publicKey: Uint8Array;
    sign(message: Uint8Array, context: Uint8Array): Uint8Array;
    destroy(): void;
}
/** Generate a fresh in-memory signer with the runtime's cryptographic random source. */
export declare function createQuantumSigner(algorithm: QuantumSignatureAlgorithm): QuantumSigner;
/** Restore from an algorithm-specific, wallet-managed key-generation seed. */
export declare function restoreQuantumSigner(algorithm: QuantumSignatureAlgorithm, seed: Uint8Array): QuantumSigner;
/** Verify a standard detached signature over the original message and application context. */
export declare function verifyQuantumSignature(input: QuantumSignatureInput): boolean;
