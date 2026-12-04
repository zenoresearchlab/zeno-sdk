import { requestJson as engineFetch } from "../transport.js";
import { type EngineExecution, type EngineOperation } from "./types.js";
export declare function clearEngineKey(): void;
export { engineFetch };
export declare function prepareEncryptedInputs(address: string, a: number, b: number, operation: EngineOperation): Promise<{
    payloadId: string;
    commitment: string;
}>;
export declare function executePreparedInputs(payloadId: string): Promise<EngineExecution>;
export declare function hasDisclosureKey(address: string, keyId: string): Promise<boolean>;
export declare function decryptExecution(address: string, execution: EngineExecution): Promise<number>;
