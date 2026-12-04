import { encodeAbiParameters, keccak256, parseAbiParameters } from "viem";
export const assetKinds = ["shield", "send", "bridge", "unshield"];
export const maxAssetUnits = BigInt("10000000000");
export function assetBinding(deployment, chain, kind, owner, recipient, nonce) {
    return keccak256(encodeAbiParameters(parseAbiParameters("bytes32,uint256,string,address,address,bytes32"), [
        deployment,
        BigInt(chain),
        kind,
        owner,
        recipient,
        nonce,
    ]));
}
