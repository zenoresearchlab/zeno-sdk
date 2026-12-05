import { type Address } from "viem";
export type NativePayment = Readonly<{
    chainId: number;
    recipient: Address;
    amountBaseUnits: bigint;
}>;
/** Encode an ERC-681 request with the selected chain, address and exact native amount. */
export declare function createNativePaymentUri(payment: NativePayment): string;
/** Parse the native ERC-681 subset with an explicit address, chain ID and a single value parameter. */
export declare function parseNativePaymentUri(uri: string): NativePayment;
