export declare const engineContextId = "zeno:bfv:n4096:t20:tc128:v1";
export declare const engineOperations: {
    readonly add: "Addition";
    readonly subtract: "Subtraction";
    readonly multiply: "Multiplication";
};
export type EngineOperation = keyof typeof engineOperations;
export declare function isEngineOperation(value: unknown): value is EngineOperation;
export declare function inputValue(value: number): number;
export type EncryptedPair = {
    recipient: string;
    payloadId: string;
    contextId: string;
    keyId: string;
    operation: EngineOperation;
    inputs: [string, string];
};
export type EngineExecution = {
    id: string;
    payloadId: string;
    keyId: string;
    operation: EngineOperation;
    inputRefs: [string, string];
    outputRef: string | null;
    outputDigest: `0x${string}` | null;
    status: "evaluating" | "completed" | "failed";
    durationMs: number | null;
    messageId: string | null;
    at: string;
};
export type CiphertextRecord = {
    ref: string;
    keyId: string;
    kind: "Input A" | "Input B" | "Result";
    bytes: number;
    at: string;
    owner: string;
    messageId: string | null;
    receiver: string | null;
    contextId: string;
};
export type EngineHistory = {
    executions: EngineExecution[];
    ciphertexts: CiphertextRecord[];
};
