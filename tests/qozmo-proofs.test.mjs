import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { slh_dsa_sha2_256f } from "@noble/post-quantum/slh-dsa.js";
import { verifyQozmoKeyProof } from "../dist/qozmo/proofs.js";

const hex = bytes => "0x" + Buffer.from(bytes).toString("hex");
const fingerprintOf = bytes => hex(createHash("sha256").update(bytes).digest());
const suite = "SLH-DSA-SHA2-256f";
const domain = "qozmo/quantum-proof/slh-dsa-sha2-256f/v1";
const address = "0x52908400098527886E0F7030069857D2E4169EE7";
const createdAt = "2026-11-23T00:12:52.003Z";
const nonce = "0x" + "3a".repeat(32);
const message = [
  "Qozmo Quantum Lab",
  `Domain: ${domain}`,
  "Purpose: Local key proof only; not a transaction or account protection.",
  `Algorithm: ${suite}`,
  `Address context: ${address}`,
  "Chain ID: 46630",
  `Created at: ${createdAt}`,
  `Nonce: ${nonce}`,
].join("\n");

// Public reproducible test seed. Qozmo exports the signed message and raw key as hex.
const keys = slh_dsa_sha2_256f.keygen(Uint8Array.from({ length: 96 }, (_, i) => i));
function signatureFor(text, context = domain) {
  return hex(slh_dsa_sha2_256f.sign(Buffer.from(text), keys.secretKey, { context: Buffer.from(context) }));
}
const proof = {
  version: 1, algorithm: suite, publicKey: hex(keys.publicKey), fingerprint: fingerprintOf(keys.publicKey),
  createdAt, message, signature: signatureFor(message),
};

test("imports a Quantum Lab v1 export and checks the expected signer and signed context", async () => {
  const json = JSON.stringify(proof, null, 2);
  const result = await verifyQozmoKeyProof(json, { fingerprint: proof.fingerprint, address, chainId: 46630 });
  assert.deepEqual(result, {
    version: 1, algorithm: suite, publicKey: proof.publicKey, fingerprint: proof.fingerprint,
    address, chainId: 46630, createdAt, nonce,
  });
  assert.deepEqual(await verifyQozmoKeyProof(json, { address: address.toLowerCase() }), result);
  assert.equal(await verifyQozmoKeyProof(json, { fingerprint: nonce }), null);
  assert.equal(await verifyQozmoKeyProof(json, { address: "0x" + "01".repeat(20) }), null);
  assert.equal(await verifyQozmoKeyProof(json, { chainId: 4663 }), null);
});

test("rejects a different key, fingerprint, SLH-DSA context, or changed signed message", async () => {
  const otherKey = Uint8Array.from(keys.publicKey);
  otherKey[1] ^= 1;
  const otherSignature = proof.signature.slice(0, -1) + (proof.signature.endsWith("0") ? "1" : "0");
  for (const changes of [
    { publicKey: hex(otherKey), fingerprint: fingerprintOf(otherKey) },
    { fingerprint: fingerprintOf(otherKey) },
    { signature: signatureFor(message, "some-other-wallet") },
    { signature: otherSignature },
    { message: message.replace("Chain ID: 46630", "Chain ID: 4663") },
  ]) {
    assert.equal(await verifyQozmoKeyProof(JSON.stringify({ ...proof, ...changes })), null);
  }
});

test("accepts only the canonical signed message and bounded export schema", async () => {
  for (const text of [
    message.replace(address, address.toLowerCase()),
    message.replace("Chain ID: 46630", "Chain ID: 046630"),
    message.replace(domain, domain + "/other"),
    message + "\n",
  ]) {
    // These are valid signatures for their messages but incompatible with Qozmo v1.
    assert.equal(await verifyQozmoKeyProof(JSON.stringify({ ...proof, message: text, signature: signatureFor(text) })), null);
  }
  for (const input of [
    "true", "[]", "{", "null", " ".repeat(120_001),
    JSON.stringify({ ...proof, version: 2 }),
    JSON.stringify({ ...proof, publicKey: proof.publicKey.toUpperCase() }),
    JSON.stringify({ ...proof, signature: proof.signature.slice(0, -2) }),
    JSON.stringify({ ...proof, createdAt: "2026-11-31T00:12:52.003Z" }),
    JSON.stringify({ ...proof, createdAt: "2026-11-23T00:12:53.003Z" }),
    JSON.stringify({ ...proof, chainId: 46630 }),
  ]) assert.equal(await verifyQozmoKeyProof(input), null);
});
