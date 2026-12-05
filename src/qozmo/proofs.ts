import { getAddress, hexToBytes, isAddress, sha256, type Address, type Hex } from "viem";

const algorithm = "SLH-DSA-SHA2-256f";
const domain = "qozmo/quantum-proof/slh-dsa-sha2-256f/v1";
const encoder = new TextEncoder();
const signatureContext = encoder.encode(domain);
const jsonByteLimit = 120_000;
const fields = ["version", "algorithm", "publicKey", "fingerprint", "message", "signature", "createdAt"];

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

function canonicalHex(value: unknown, bytes: number): value is Hex {
  return typeof value === "string" && value.length === 2 + bytes * 2
    && value.startsWith("0x") && !/[^0-9a-f]/.test(value.slice(2));
}

function signedContext(message: string, createdAt: string) {
  const [title, domainLine, purpose, suite, addressLine, chainLine, timestamp, nonceLine, ...extra] = message.split("\n");
  if (extra.length || title !== "Qozmo Quantum Lab" || domainLine !== `Domain: ${domain}` ||
      purpose !== "Purpose: Local key proof only; not a transaction or account protection." ||
      suite !== `Algorithm: ${algorithm}` || timestamp !== `Created at: ${createdAt}`) return null;

  const address = addressLine?.slice("Address context: ".length);
  const chainId = Number(chainLine?.slice("Chain ID: ".length));
  const nonce = nonceLine?.slice("Nonce: ".length);
  if (!address || !isAddress(address) || addressLine !== `Address context: ${getAddress(address)}` ||
      !Number.isSafeInteger(chainId) || chainId <= 0 || chainLine !== `Chain ID: ${chainId}` ||
      !canonicalHex(nonce, 32) || nonceLine !== `Nonce: ${nonce}`) return null;

  return { address, chainId, nonce };
}

/**
 * Verify a public JSON export from Qozmo Quantum Lab locally. The signed nonce
 * and timestamp originate with the signer. A saved proof can be replayed.
 */
export async function verifyQozmoKeyProof(
  json: string,
  expected: QozmoKeyProofExpectations = {},
): Promise<VerifiedQozmoKeyProof | null> {
  if (typeof json !== "string" || json.length > jsonByteLimit || encoder.encode(json).length > jsonByteLimit)
    return null;
  let value: unknown;
  try { value = JSON.parse(json); } catch { return null; }
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).length !== fields.length || !fields.every(key => Object.hasOwn(value, key))) return null;

  const { version, algorithm: suite, publicKey, fingerprint, message, signature, createdAt } = value as Record<string, unknown>;
  if (version !== 1 || suite !== algorithm || !canonicalHex(publicKey, 64) ||
      !canonicalHex(fingerprint, 32) || !canonicalHex(signature, 49_856) ||
      typeof message !== "string" || message.length > 1_024 || typeof createdAt !== "string" ||
      createdAt.length !== 24 || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(createdAt)) return null;
  const timestamp = Date.parse(createdAt);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString() !== createdAt) return null;
  const context = signedContext(message, createdAt);
  if (!context || sha256(publicKey) !== fingerprint) return null;
  if (expected.fingerprint !== undefined &&
      (typeof expected.fingerprint !== "string" || expected.fingerprint.toLowerCase() !== fingerprint)) return null;
  if (expected.address !== undefined &&
      (!isAddress(expected.address) || getAddress(expected.address) !== context.address)) return null;
  if (expected.chainId !== undefined && expected.chainId !== context.chainId) return null;

  const { slh_dsa_sha2_256f } = await import("@noble/post-quantum/slh-dsa.js");
  const valid = slh_dsa_sha2_256f.verify(hexToBytes(signature), encoder.encode(message), hexToBytes(publicKey), {
    context: signatureContext,
  });
  return valid ? { version, algorithm, publicKey, fingerprint, createdAt, ...context } : null;
}
