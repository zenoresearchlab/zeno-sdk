import { type Address } from "viem";
declare const paymentChains: readonly [1, 10, 137, 4663, 46630, 8453, 42161, 11155111, 84532];
export type QozmoPaymentChainId = (typeof paymentChains)[number];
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
export type QozmoPaymentInput = Pick<QozmoPaymentRequest, "chainId" | "recipient" | "amount"> & Partial<Omit<QozmoPaymentRequest, "chainId" | "recipient" | "amount" | "version">>;
/** Build a native currency invoice. The default payment window is 24 hours. */
export declare function createQozmoPaymentRequest(input: QozmoPaymentInput): QozmoPaymentRequest;
/** Share the full invoice with a Qozmo web wallet origin selected by the caller. */
export declare function qozmoPaymentLink(request: QozmoPaymentRequest, walletOrigin: string): string;
/** ERC-681 encodes the recipient, network and wei amount. Use the web link for the full invoice. */
export declare function qozmoPaymentUri(request: QozmoPaymentRequest): string;
export {};
