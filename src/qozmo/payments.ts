import { getAddress, isAddress, maxUint256, parseEther, zeroAddress, type Address } from "viem";

// Networks understood by Qozmo's published payment request reader.
const paymentChains = [1, 10, 137, 4663, 46630, 8453, 42161, 11155111, 84532] as const;
export type QozmoPaymentChainId = (typeof paymentChains)[number];
const day = 24 * 60 * 60 * 1000;
const invoiceFields = ["version", "id", "chainId", "recipient", "amount", "label", "createdAt", "expiresAt"];

export type QozmoPaymentRequest = Readonly<{
  version: 1;
  id: string;
  chainId: QozmoPaymentChainId;
  recipient: Address;
  amount: string;
  label: string;
  createdAt: string;
  expiresAt: string;
}>;

export type QozmoPaymentInput = Pick<QozmoPaymentRequest, "chainId" | "recipient" | "amount"> &
  Partial<Omit<QozmoPaymentRequest, "chainId" | "recipient" | "amount" | "version">>;

function isoTime(value: string) {
  const time = typeof value === "string" ? Date.parse(value) : NaN;
  if (!Number.isFinite(time) || new Date(time).toISOString() !== value)
    throw new Error("Use a canonical UTC ISO timestamp for the payment.");
  return time;
}

function wei(amount: string) {
  if (typeof amount !== "string" || !/^(0|[1-9]\d{0,59})(\.\d{1,18})?$/.test(amount))
    throw new Error("Enter the native currency amount as a decimal string with up to 18 decimal places.");
  const value = parseEther(amount);
  if (value <= BigInt(0) || value > maxUint256) throw new Error("The payment amount is outside the uint256 range.");
  return value;
}

function validate(request: QozmoPaymentRequest) {
  if (!request || typeof request !== "object" || Array.isArray(request) ||
      Object.keys(request).length !== invoiceFields.length ||
      !invoiceFields.every(field => Object.hasOwn(request, field)) || request.version !== 1 ||
      !paymentChains.includes(request.chainId))
    throw new Error("Expected a Qozmo v1 native payment on a supported chain.");
  if (typeof request.id !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(request.id))
    throw new Error("The payment ID must be a lowercase UUID.");
  if (typeof request.recipient !== "string" || !isAddress(request.recipient, { strict: true }) ||
      request.recipient.toLowerCase() === zeroAddress)
    throw new Error("A nonzero recipient address with a valid checksum is required.");
  if (typeof request.label !== "string" || request.label.length > 100 ||
      /[\u0000-\u001f\u007f]/u.test(request.label))
    throw new Error("Use a payment label of at most 100 characters without control characters.");
  const duration = isoTime(request.expiresAt) - isoTime(request.createdAt);
  if (duration <= 0 || duration > 30 * day) throw new Error("The payment window must be positive and at most 30 days.");
  return wei(request.amount);
}

/** Build a native currency invoice. The default payment window is 24 hours. */
export function createQozmoPaymentRequest(input: QozmoPaymentInput): QozmoPaymentRequest {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).some(key => key === "version" || !invoiceFields.includes(key)))
    throw new Error("Expected Qozmo native payment input fields.");
  const createdAt = input.createdAt === undefined ? new Date().toISOString() : input.createdAt;
  const request: QozmoPaymentRequest = {
    version: 1,
    id: input.id === undefined ? globalThis.crypto.randomUUID() : input.id,
    chainId: input.chainId,
    recipient: input.recipient,
    amount: input.amount,
    label: input.label === undefined ? "" : input.label,
    createdAt,
    expiresAt: input.expiresAt === undefined ? new Date(isoTime(createdAt) + day).toISOString() : input.expiresAt,
  };
  validate(request);
  return Object.freeze({ ...request, recipient: getAddress(request.recipient) });
}

/** Share the full invoice with a Qozmo web wallet origin selected by the caller. */
export function qozmoPaymentLink(request: QozmoPaymentRequest, walletOrigin: string): string {
  validate(request);
  if (typeof walletOrigin !== "string" || !/^https?:\/\/[^/?#\\\s]+\/?$/i.test(walletOrigin))
    throw new Error("Supply a wallet origin without a path, query or fragment.");
  const url = new URL(walletOrigin);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) ||
      url.username || url.password || url.href !== url.origin + "/")
    throw new Error("Supply a trusted HTTPS wallet origin or a local development origin.");
  url.pathname = "/dashboard/";
  url.searchParams.set("payment", JSON.stringify({ ...request, recipient: getAddress(request.recipient) }));
  url.hash = "payments";
  return url.href;
}

/** ERC-681 encodes the recipient, network and wei amount. Use the web link for the full invoice. */
export function qozmoPaymentUri(request: QozmoPaymentRequest): string {
  const value = validate(request);
  const now = Date.now();
  if (now < Date.parse(request.createdAt) || now >= Date.parse(request.expiresAt))
    throw new Error("The payment request is outside its validity window.");
  return `ethereum:${getAddress(request.recipient)}@${request.chainId}?value=${value}`;
}
