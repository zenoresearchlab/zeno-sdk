import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { slh_dsa_sha2_256f } from "@noble/post-quantum/slh-dsa.js";
import { abytes } from "@noble/post-quantum/utils.js";
const suites = {
    "ML-DSA-65": ml_dsa65,
    "SLH-DSA-SHA2-256f": slh_dsa_sha2_256f,
};
function suiteFor(algorithm) {
    if (typeof algorithm !== "string" || !Object.hasOwn(suites, algorithm)) {
        throw new TypeError("Unsupported post-quantum signature algorithm.");
    }
    return suites[algorithm];
}
function checkMessage(message, context) {
    abytes(message, undefined, "message");
    abytes(context, undefined, "context");
    if (context.length === 0 || context.length > 255) {
        throw new RangeError("The signature context must contain 1 to 255 bytes.");
    }
}
function makeSigner(algorithm, suite, seed) {
    const { publicKey, secretKey } = suite.keygen(seed);
    let destroyed = false;
    return Object.freeze({
        algorithm,
        get publicKey() { return publicKey.slice(); },
        sign(message, context) {
            if (destroyed)
                throw new Error("This signer has been destroyed.");
            checkMessage(message, context);
            return suite.sign(message, secretKey, { context });
        },
        destroy() {
            destroyed = true;
            secretKey.fill(0);
        },
    });
}
/** Generate a fresh in-memory signer with the runtime's cryptographic random source. */
export function createQuantumSigner(algorithm) {
    return makeSigner(algorithm, suiteFor(algorithm));
}
/** Restore from an algorithm-specific, wallet-managed key-generation seed. */
export function restoreQuantumSigner(algorithm, seed) {
    const suite = suiteFor(algorithm);
    abytes(seed, suite.lengths.seed, "seed");
    const copy = new Uint8Array(seed);
    try {
        return makeSigner(algorithm, suite, copy);
    }
    finally {
        copy.fill(0);
    }
}
/** Verify a standard detached signature over the original message and application context. */
export function verifyQuantumSignature(input) {
    try {
        const { algorithm, publicKey, message, signature, context } = input;
        const suite = suiteFor(algorithm);
        checkMessage(message, context);
        abytes(publicKey, suite.lengths.publicKey, "publicKey");
        abytes(signature, suite.lengths.signature, "signature");
        return suite.verify(signature, message, publicKey, { context });
    }
    catch {
        return false;
    }
}
