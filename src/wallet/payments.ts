import { getAddress, isAddress, maxUint256, zeroAddress, type Address } from "viem";

export type NativePayment = Readonly<{
  chainId: number;
  recipient: Address;
  amountBaseUnits: bigint;
}>;

function checkedPayment(payment: NativePayment): NativePayment {
  if (!payment || typeof payment !== "object" || Array.isArray(payment) ||
      Object.keys(payment).some(key => !["chainId", "recipient", "amountBaseUnits"].includes(key))) {
    throw new Error("Provide a native payment with a chain ID, recipient and amount in base units.");
  }
  const { chainId, recipient, amountBaseUnits } = payment;
  if (!Number.isSafeInteger(chainId) || chainId <= 0) throw new Error("Use a positive, safe integer chain ID.");
  if (typeof recipient !== "string" || !isAddress(recipient, { strict: true }) || recipient.toLowerCase() === zeroAddress) {
    throw new Error("Use a nonzero EVM recipient address with a valid checksum or lowercase spelling.");
  }
  if (typeof amountBaseUnits !== "bigint" || amountBaseUnits <= BigInt(0) || amountBaseUnits > maxUint256) {
    throw new Error("The payment amount must be a positive uint256 in base units.");
  }
  return { chainId, recipient: getAddress(recipient), amountBaseUnits };
}

/** Encode an ERC-681 request with the selected chain, address and exact native amount. */
export function createNativePaymentUri(payment: NativePayment): string {
  const { chainId, recipient, amountBaseUnits } = checkedPayment(payment);
  return `ethereum:${recipient}@${chainId}?value=${amountBaseUnits}`;
}

/** Parse the native ERC-681 subset with an explicit address, chain ID and a single value parameter. */
export function parseNativePaymentUri(uri: string): NativePayment {
  const parts = typeof uri === "string" && uri.length <= 512 &&
    /^ethereum:(?:pay-)?(0x[0-9a-fA-F]{40})@(\d+)\?value=(\+?(?:\d+|\d*\.\d+)(?:[eE]\d+)?)$/.exec(uri);
  if (!parts) throw new Error("Expected an ERC-681 native payment URI with an explicit chain and value.");
  const [, recipient, chain, value] = parts;
  const [mantissa, exponent = "0"] = value.replace(/^\+/, "").split(/[eE]/);
  const [whole, fraction = ""] = mantissa.split(".");
  const digits = (whole + fraction).replace(/^0+/, "");
  const scale = Number(exponent) - fraction.length;
  // Bound the resulting integer before allocating padding. ERC-681 requires
  // the exponent to cover every fractional digit.
  if (!digits || scale < 0 || digits.length + scale > 78) {
    throw new Error("The native value must represent a positive whole number of base units within uint256.");
  }
  return checkedPayment({ chainId: Number(chain), recipient: recipient as Address, amountBaseUnits: BigInt(digits + "0".repeat(scale)) });
}
