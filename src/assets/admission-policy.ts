import type { AssetAdmissionPolicy, AssetKind } from "./types.js";

// Scope is admission of new risk. The relay can finish a confirmed debit or
// an escrowed deposit and the owner can still recover an unsettled deposit.
export function checkAssetAdmission(
  policy: AssetAdmissionPolicy,
  kind: AssetKind,
  canonical: boolean,
  sameRecipient: boolean,
  publicUnits: bigint,
) {
  if (kind === "unshield" || (kind === "bridge" && !canonical && sameRecipient)) return;
  if (policy.mode === "exit-only")
    throw new Error("New deposits and transfers are paused. You can bridge back to your own wallet and unshield.");
  if (kind === "shield" && publicUnits > BigInt(policy.maxShieldUnits))
    throw new Error("This deposit exceeds the configured Shield limit.");
}
