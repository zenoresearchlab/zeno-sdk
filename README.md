# ZENO browser SDK

`@zenoresearchlab/sdk` is the TypeScript package used by ZENO App. It reads the signed-in wallet session and provides clients for Assets, Engine, Gateway and Contracts. Import `@zenoresearchlab/sdk/assets` when you only need asset operations.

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

The app's [SDK quickstart](http://localhost:3000/docs/developers/quickstart) walks through wallet sign-in and encrypted addition. The [API reference](http://localhost:3000/docs/developers/api-reference) covers the inputs, outputs and access requirements of each method.
