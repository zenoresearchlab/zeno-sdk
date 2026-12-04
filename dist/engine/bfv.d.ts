import type { SEALLibrary } from "node-seal/implementation/seal.js";
import { type EngineOperation } from "./types.js";
export declare function createBfvContext(seal: SEALLibrary, plainModulusBits?: 20 | 38): import("node-seal/implementation/context.js").Context;
export declare function checkEnvelope(bytes: Uint8Array, polynomials: 2 | 3): void;
export declare function createClientKey(seal: SEALLibrary): {
    id: `${string}-${string}-${string}-${string}-${string}`;
    encrypt(value: number): Uint8Array<ArrayBufferLike>;
    decrypt(bytes: Uint8Array, operation: EngineOperation): number;
    dispose(): void;
};
