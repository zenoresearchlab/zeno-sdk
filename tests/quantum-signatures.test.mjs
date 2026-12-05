import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { test } from "node:test";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { slh_dsa_sha2_256f } from "@noble/post-quantum/slh-dsa.js";
import {
  createQuantumSigner, restoreQuantumSigner, verifyQuantumSignature,
} from "@zenoresearchlab/sdk/quantum/signatures";

const message = new TextEncoder().encode("session challenge 72");
const context = new TextEncoder().encode("wallet.example/session/v1");
const suites = [["ML-DSA-65", ml_dsa65], ["SLH-DSA-SHA2-256f", slh_dsa_sha2_256f]];

for (const [algorithm, suite] of suites) {
  test(algorithm + " signs standard detached bytes and verifies an external signer's output", () => {
    const signer = createQuantumSigner(algorithm);
    const external = suite.keygen();
    try {
      const publicKey = signer.publicKey;
      const signature = signer.sign(message, context);
      assert.equal(signer.algorithm, algorithm);
      assert.equal(publicKey.length, suite.lengths.publicKey);
      assert.equal(signature.length, suite.lengths.signature);
      assert.ok(suite.verify(signature, message, publicKey, { context }));

      const imported = {
        algorithm, publicKey: external.publicKey, message, context,
        signature: suite.sign(message, external.secretKey, { context }),
      };
      assert.ok(verifyQuantumSignature(imported));
      assert.equal(verifyQuantumSignature({ ...imported, publicKey }), false);
      assert.equal(verifyQuantumSignature({ ...imported, message: Uint8Array.of(42) }), false);
      assert.equal(verifyQuantumSignature({ ...imported, context: Uint8Array.of(1) }), false);
      imported.signature[0] ^= 1;
      assert.equal(verifyQuantumSignature(imported), false);
    } finally {
      signer.destroy();
      external.secretKey.fill(0);
    }
  });

  test(algorithm + " restores the same identity from an independently owned seed", () => {
    const seed = Uint8Array.from({ length: suite.lengths.seed }, (_, i) => i + 1);
    const original = seed.slice();
    const signer = restoreQuantumSigner(algorithm, seed);
    const restored = restoreQuantumSigner(algorithm, seed);
    try {
      assert.deepEqual(signer.publicKey, restored.publicKey);
      assert.deepEqual(seed, original);
      // The wallet can clear its seed immediately after restoring the signer.
      seed.fill(0);
      const empty = new Uint8Array();
      const maxContext = new Uint8Array(255);
      assert.ok(suite.verify(signer.sign(empty, maxContext), empty, restored.publicKey, { context: maxContext }));
      assert.throws(() => restoreQuantumSigner(algorithm, seed.subarray(1)));
      assert.throws(() => restoreQuantumSigner(algorithm, new Uint8Array(seed.length + 1)));
      assert.throws(() => restoreQuantumSigner(algorithm));
    } finally {
      signer.destroy();
      restored.destroy();
    }
    assert.throws(() => signer.sign(message, context), /destroyed/);
  });
}

test("signers isolate key views, support disposal, and reject invalid byte or suite inputs", () => {
  const algorithm = "ML-DSA-65";
  const signer = createQuantumSigner(algorithm);
  const secondSigner = createQuantumSigner(algorithm);
  try {
    const publicKey = signer.publicKey;
    assert.notDeepEqual(secondSigner.publicKey, publicKey);
    const returned = signer.publicKey;
    returned.fill(0);
    assert.deepEqual(signer.publicKey, publicKey);
    const input = { algorithm, publicKey, message, context, signature: signer.sign(message, context) };
    for (const invalid of [undefined, "not bytes", new Uint16Array(1), new Uint8Array(), new Uint8Array(256)]) {
      assert.throws(() => signer.sign(message, invalid));
      assert.equal(verifyQuantumSignature({ ...input, context: invalid }), false);
    }
    assert.throws(() => signer.sign("not bytes", context));
    assert.throws(() => createQuantumSigner("constructor"));
    for (const changes of [
      { algorithm: "constructor" }, { algorithm: "SLH-DSA-SHA2-256f" }, { message: 42 },
      { publicKey: publicKey.subarray(1) }, { signature: input.signature.subarray(1) },
    ]) assert.equal(verifyQuantumSignature({ ...input, ...changes }), false);
    signer.destroy();
    assert.throws(() => signer.sign(message, context), /destroyed/);
    assert.ok(verifyQuantumSignature(input));
  } finally {
    signer.destroy();
    secondSigner.destroy();
  }
});

test("ML-DSA-65 signatures interoperate in both directions with Node WebCrypto", async t => {
  const { subtle } = webcrypto;
  if (!subtle.constructor.supports?.("sign", "ML-DSA-65")) return t.skip("Runtime has no native ML-DSA.");
  const algorithm = "ML-DSA-65";
  const options = { name: algorithm, context };
  const signer = createQuantumSigner(algorithm);
  try {
    const key = await subtle.importKey("raw-public", signer.publicKey, algorithm, false, ["verify"]);
    assert.ok(await subtle.verify(options, key, signer.sign(message, context), message));

    const pair = await subtle.generateKey(algorithm, true, ["sign", "verify"]);
    const signature = new Uint8Array(await subtle.sign(options, pair.privateKey, message));
    const publicKey = new Uint8Array(await subtle.exportKey("raw-public", pair.publicKey));
    assert.ok(verifyQuantumSignature({ algorithm, signature, publicKey, message, context }));
  } finally {
    signer.destroy();
  }
});
