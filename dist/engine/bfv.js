import { inputValue } from "./types.js";
export function createBfvContext(seal, plainModulusBits = 20) {
    const parameters = seal.EncryptionParameters(seal.SchemeType.bfv);
    const coefficients = seal.CoeffModulus.BFVDefault(4096, seal.SecurityLevel.tc128);
    const modulus = seal.PlainModulus.Batching(4096, plainModulusBits);
    try {
        parameters.setPolyModulusDegree(4096);
        parameters.setCoeffModulus(coefficients);
        parameters.setPlainModulus(modulus);
        const context = seal.Context(parameters, true, seal.SecurityLevel.tc128);
        if (!context.parametersSet()) {
            context.delete();
            throw new Error("BFV parameters unavailable.");
        }
        return context;
    }
    finally {
        modulus.delete();
        coefficients.delete();
        parameters.delete();
    }
}
// SEAL 4.1, uncompressed BFV ciphertext with degree 4096 and two coefficient moduli.
// Bound both outer and nested buffers before handing any bytes to native deserialization.
export function checkEnvelope(bytes, polynomials) {
    const words = polynomials * 4096 * 2;
    if (bytes.length !== 113 + words * 8)
        throw new Error("Invalid BFV envelope size.");
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (const offset of [0, 89]) {
        if (view.getUint16(offset, true) !== 0xa15e ||
            bytes[offset + 2] !== 16 ||
            bytes[offset + 3] !== 4 ||
            bytes[offset + 4] !== 1 ||
            bytes[offset + 5] !== 0 ||
            view.getBigUint64(offset + 8, true) !== BigInt(bytes.length - offset))
            throw new Error("Invalid BFV serialization.");
    }
    if (bytes[48] !== 0 ||
        view.getBigUint64(49, true) !== BigInt(polynomials) ||
        view.getBigUint64(57, true) !== BigInt(4096) ||
        view.getBigUint64(65, true) !== BigInt(2) ||
        view.getBigUint64(105, true) !== BigInt(words))
        throw new Error("Unexpected BFV ciphertext parameters.");
}
export function createClientKey(seal) {
    const context = createBfvContext(seal), generator = seal.KeyGenerator(context);
    const publicKey = generator.createPublicKey(), secret = generator.secretKey();
    const encryptor = seal.Encryptor(context, publicKey), decryptor = seal.Decryptor(context, secret);
    const encoder = seal.BatchEncoder(context);
    publicKey.delete();
    secret.delete();
    generator.delete();
    return {
        id: crypto.randomUUID(),
        encrypt(value) {
            const plain = seal.PlainText(), cipher = seal.CipherText();
            try {
                encoder.encode(Int32Array.of(inputValue(value)), plain);
                encryptor.encrypt(plain, cipher);
                return cipher.saveArray(seal.ComprModeType.none);
            }
            finally {
                cipher.delete();
                plain.delete();
            }
        },
        decrypt(bytes, operation) {
            checkEnvelope(bytes, operation === "multiply" ? 3 : 2);
            const cipher = seal.CipherText(), plain = seal.PlainText();
            try {
                cipher.loadArray(context, bytes);
                decryptor.decrypt(cipher, plain);
                return Number(encoder.decode(plain, true)[0]);
            }
            finally {
                plain.delete();
                cipher.delete();
            }
        },
        dispose() {
            encoder.delete();
            decryptor.delete();
            encryptor.delete();
            context.delete();
        },
    };
}
