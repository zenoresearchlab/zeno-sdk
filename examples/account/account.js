import { connectProtocolClient } from "@zenoresearchlab/sdk";

const output = document.getElementById("account");

try {
  const client = await connectProtocolClient();
  const state = await client.assets.snapshot();
  output.textContent = JSON.stringify({
    wallet: state.wallet,
    chainId: state.chain,
    publicBalanceBaseUnits: state.publicUnits,
    decimals: state.decimals,
    assetService: state.available ? "Available" : state.reason,
    activity: state.operations.map(({ id, kind, status }) => ({ id, kind, status })),
  }, null, 2);
} catch (error) {
  output.textContent = error instanceof Error ? error.message : "Could not read the account.";
}
