# ZENO SDK

`@zenoresearchlab/sdk` is a TypeScript toolkit for wallet developers. Use it to sign and verify messages with post-quantum keys, encode native EVM payment requests, or check a smart-account operation. These modules run independently of a ZENO deployment or session. The package also includes the authenticated protocol clients used by ZENO App.

## Build and install

In the ZENO App checkout, this repository lives at `packages/sdk/zeno-sdk`. Run the workspace commands below from the ZENO App root with Node.js 24 and npm.

```sh
npm ci
npm run build --workspace @zenoresearchlab/sdk
```

The workspace links the package into ZENO App. When editing the SDK, run `npm run dev --workspace @zenoresearchlab/sdk` in a second terminal to rebuild the package as you save changes.

The package lives in this repository and its npm manifest marks it private. To install it in another browser project, create a local tarball. npm prints its filename in the terminal.

```sh
npm pack --workspace @zenoresearchlab/sdk
```

If you cloned only the SDK, run `npm install` and `npm pack` from the SDK root to build the same tarball. In the consuming project's directory, run `npm install /path/to/the-generated.tgz` with the path to that file.

## Entry points

| Import | Purpose |
| --- | --- |
| `@zenoresearchlab/sdk/quantum/signatures` | Generate or restore a signer and verify detached post-quantum signatures locally. |
| `@zenoresearchlab/sdk/wallet/payments` | Create and parse an ERC-681 native payment URI for a chain selected by your application. |
| `@zenoresearchlab/sdk/wallet/receipts` | Check the execution of one ERC-4337 v0.7 UserOperation through your own viem public client. |
| `@zenoresearchlab/sdk` | Call `connectProtocolClient()` after ZENO wallet sign-in to use Assets, Engine, Gateway and Contracts. |
| `@zenoresearchlab/sdk/assets` | Use `assetClient` for ZENO asset operations and `assetUnits` to convert decimal strings to six-decimal base units. |

## Add post-quantum signatures to a wallet

Choose `ML-DSA-65` or `SLH-DSA-SHA2-256f` and define the exact message bytes and signing context your application accepts. The context is a 1–255 byte identifier for your application, purpose and format version. Both parties supply the same context when signing and verifying. [NIST FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) · [NIST FIPS 205](https://csrc.nist.gov/pubs/fips/205/final)

```ts
import {
  createQuantumSigner, verifyQuantumSignature,
} from "@zenoresearchlab/sdk/quantum/signatures";

const signer = createQuantumSigner("ML-DSA-65");
const bytes = new TextEncoder();
const context = bytes.encode("example.wallet/document-approval/v1");
const message = bytes.encode("Approve document 42, revision 3");

try {
  const publicKey = signer.publicKey;
  const signature = signer.sign(message, context);
  const valid = verifyQuantumSignature({
    algorithm: signer.algorithm, publicKey, message, signature, context,
  });
  console.log(valid); // true
} finally {
  signer.destroy();
}
```

`createQuantumSigner` creates an in-memory key and exposes its public key. For a persistent identity, use `restoreQuantumSigner(algorithm, seed)` from the first enrollment onward. Generate and protect an independent cryptographically random seed in your wallet's keystore. ML-DSA-65 requires 32 bytes and SLH-DSA-SHA2-256f requires 96 bytes. Restoring from the same algorithm and seed reproduces the public key. Call `destroy()` on lock to clear the signer's secret-key buffer and disable further signing.

A verifier should obtain the expected public key from the application's enrollment record and use its own expected algorithm, message and context. For wallet sign-in, the service should issue an expiring challenge and consume it once. These signatures authenticate off-chain messages. Enforcing post-quantum approval for EVM spending requires a compatible account validator.

## Request a native payment

Encode the chain, recipient and exact amount in the chain's smallest native unit. The resulting URI can be shared directly or encoded as a QR code. Wallets can parse the URI and show the decoded request for review. [ERC-681](https://eips.ethereum.org/EIPS/eip-681)

```ts
import {
  createNativePaymentUri, parseNativePaymentUri, type NativePayment,
} from "@zenoresearchlab/sdk/wallet/payments";

export function preparePayment(payment: NativePayment) {
  const uri = createNativePaymentUri(payment);
  const { chainId, recipient, amountBaseUnits } = parseNativePaymentUri(uri);
  return { uri, chainId, recipient, amountBaseUnits };
}
```

Pass `amountBaseUnits` as a positive `bigint`. For example, `5_000_000_000_000_000n` represents 0.005 native tokens on a chain with 18 decimal places. Creating or reading a URI makes no RPC call.

## Inspect a smart-account receipt

Supply a viem client for the expected chain, the sender account, the bundle transaction hash and the UserOperation hash. The SDK checks the event emitted by the canonical v0.7 EntryPoint by default. Set `entryPoint` from your application's trusted chain configuration when using a compatible custom deployment. [ERC-4337](https://eips.ethereum.org/EIPS/eip-4337)

```ts
import type { PublicClient } from "viem";
import {
  inspectUserOperationReceipt, type UserOperationReceiptRequest,
} from "@zenoresearchlab/sdk/wallet/receipts";

export async function checkOperation(client: PublicClient, request: UserOperationReceiptRequest) {
  const receipt = await inspectUserOperationReceipt(client, request);
  if (receipt.status === "unverified") return receipt.reason;
  return receipt.status;
}
```

`succeeded` and `execution-reverted` describe the matched operation at the observed canonical block. `not-found` means the RPC has no bundle receipt yet. `unverified` includes a reason such as a missing event or a changed block hash. Network mismatches and RPC failures reject the promise. Apply your chain's finality policy before treating the result as settled.

## Run the ZENO account example

The example reads the wallet's public mock USDC balance and lists its operations. It uses the existing ZENO wallet session. Serve the example with the same scheme, host and port as the ZENO App so the browser can use the session cookie for `/api/auth/session` and `/api/protocol/assets`.

From the ZENO App root, bundle the example and serve it through the local app.

```sh
mkdir -p public/sdk-example
cp packages/sdk/zeno-sdk/examples/account/index.html public/sdk-example/index.html
npm exec --offline -- esbuild packages/sdk/zeno-sdk/examples/account/account.js --bundle --platform=browser --format=esm --outfile=public/sdk-example/account.js
npm run dev
```

Open [ZENO App](http://localhost:3000/app), connect your wallet and sign the challenge. In the same browser, open the [account example](http://localhost:3000/sdk-example/index.html). An active asset deployment supplies the balance and activity. If public token data is unavailable, the example displays the status returned by the API. These files in `public/sdk-example` are local build output.
