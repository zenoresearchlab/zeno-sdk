# ZENO browser SDK

`@zenoresearchlab/sdk` is the TypeScript package used by ZENO App. Its protocol clients use the signed-in wallet session for Assets, Engine, Gateway and Contracts. Its Qozmo wallet helpers work from any origin, including a wallet extension, without a ZENO session.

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

## Run the browser example

The example reads the wallet's public mock USDC balance and lists its operations. It uses the existing ZENO wallet session. Serve the example with the same scheme, host and port as the ZENO App so the browser can use the session cookie for `/api/auth/session` and `/api/protocol/assets`. A separate application's frontend can use the package when it shares that origin. Authentication from a different website is outside the current SDK.

From the ZENO App root, bundle the example and serve it through the local app.

```sh
mkdir -p public/sdk-example
cp packages/sdk/zeno-sdk/examples/account/index.html public/sdk-example/index.html
npm exec --offline -- esbuild packages/sdk/zeno-sdk/examples/account/account.js --bundle --platform=browser --format=esm --outfile=public/sdk-example/account.js
npm run dev
```

Open [ZENO App](http://localhost:3000/app), connect your wallet and sign the challenge. In the same browser, open the [account example](http://localhost:3000/sdk-example/index.html). An active asset deployment supplies the balance and activity. If public token data is unavailable, the example displays the status returned by the API. These files in `public/sdk-example` are local build output.

## Entry points

| Import | Usage |
| --- | --- |
| `@zenoresearchlab/sdk` | Call `connectProtocolClient()` after wallet sign-in. Use `client.session`, `client.assets`, or its Engine, Gateway and Contracts methods. |
| `@zenoresearchlab/sdk/assets` | Import `assetClient` for asset operations and `assetUnits` to convert a decimal string to six-decimal base units. |
| `@zenoresearchlab/sdk/qozmo/payments` | Create a native-currency invoice and encode it for the Qozmo dashboard or an ERC-681 QR code. |
| `@zenoresearchlab/sdk/qozmo/proofs` | Verify an exported Qozmo Quantum Lab v1 proof locally using SLH-DSA-SHA2-256f. |
| `@zenoresearchlab/sdk/qozmo/receipts` | Read the execution outcome of one ERC-4337 v0.7 operation through a supplied viem public client. |

The app's [SDK quickstart](http://localhost:3000/docs/developers/quickstart) walks through wallet sign-in and encrypted addition. The [API reference](http://localhost:3000/docs/developers/api-reference) covers the inputs, outputs and access requirements of each method.

## Qozmo wallet integrations

### Request a native payment

Pass the recipient selected by the merchant and the wallet origin configured by your application. The example requests exactly 0.005 test ETH on Robinhood Testnet. Creating the invoice generates a UUID and a 24-hour validity window. An explicit `expiresAt` may extend the window to 30 days.

```ts
import type { Address } from "viem";
import {
  createQozmoPaymentRequest, qozmoPaymentLink, qozmoPaymentUri,
} from "@zenoresearchlab/sdk/qozmo/payments";

export function requestTestPayment(recipient: Address, trustedWalletOrigin: string) {
  const invoice = createQozmoPaymentRequest({
    chainId: 46630, recipient, amount: "0.005", label: "Test payment",
  });
  return {
    invoice,
    walletLink: qozmoPaymentLink(invoice, trustedWalletOrigin),
    qrPayload: qozmoPaymentUri(invoice),
  };
}
```

The dashboard link preserves the label, ID and expiry. The QR payload carries the chain, address and integer amount in base units. A saved QR can still be scanned after expiry. Recheck the invoice window and received amount when crediting a payment. [Qozmo payment format](https://github.com/qozmowallet/qozmowallet/blob/main/lib/wallet/payments.ts)

### Verify a Quantum Lab proof

Import the public JSON file exported by the wallet. Supply a fingerprint you obtained independently to check a known identity. The verifier returns signed metadata on success and `null` for a malformed proof, a bad signature or a mismatch with the supplied expectations.

```ts
import type { Hex } from "viem";
import { verifyQozmoKeyProof } from "@zenoresearchlab/sdk/qozmo/proofs";

export async function checkKnownKey(json: string, trustedFingerprint: Hex) {
  return verifyQozmoKeyProof(json, { fingerprint: trustedFingerprint, chainId: 46630 });
}
```

The signer chooses the nonce and timestamp. A saved proof demonstrates possession of the SLH-DSA key when it was created. The EVM address is signed context. Wallet login, proof freshness and transaction approval each need their own checks. [Qozmo Quantum Lab proof format](https://github.com/qozmowallet/qozmowallet/blob/main/lib/wallet/quantum.ts)

### Inspect a smart-account receipt

Pass a public RPC client for the selected chain, the bundle transaction hash and the wallet's UserOperation hash. These hashes identify different objects. The SDK matches the account and operation against the canonical v0.7 EntryPoint event in the transaction receipt.

```ts
import { createPublicClient, http } from "viem";
import { inspectQozmoOperationReceipt } from "@zenoresearchlab/sdk/qozmo/receipts";

const client = createPublicClient({ transport: http("https://rpc.testnet.chain.robinhood.com") });
const receipt = await inspectQozmoOperationReceipt(client, {
  chainId: 46630,
  account: "0xdb09E41fC28EDD6f2dC38C00D6A9340625Ce4A3B",
  transactionHash: "0xc24e471f61c604bf48032ff734a2c967f0c8ec14dd0be675eec12339e818a376",
  userOpHash: "0x4910e18b580d13a43f22312e684ca2f422fa58173159993d2878fb11a575d40b",
});
console.log(receipt.status); // succeeded for this historical operation
```

`succeeded` and `execution-reverted` report the matched operation's outcome at the observed block. `not-found` means the node has no receipt for the bundle hash. `unverified` includes a reason, such as a missing event or a block hash that no longer matches. A network mismatch or transport failure rejects the promise. An application that releases funds should independently match the intended payment and apply its chain finality policy. [ERC-4337](https://eips.ethereum.org/EIPS/eip-4337)
