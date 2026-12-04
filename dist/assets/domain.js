import { encodeAbiParameters, keccak256, parseAbiParameters, stringToHex, zeroAddress, } from "viem";
const domain = keccak256(stringToHex("zeno:confidential-asset:v1"));
export function assetChainProfile(chain) {
    switch (chain) {
        case 31337:
            return { chain, canonicalChain: 31337, bridgeChain: 31338 };
        case 31338:
            return { chain, canonicalChain: 31337, bridgeChain: 31337 };
        case 4663:
        case 46630:
            return { chain, canonicalChain: chain, bridgeChain: null };
        default:
            return null;
    }
}
/** Mirrors ConfidentialAssetEndpoint's request hash for wallet previews and relay verification. */
export function computeAssetRequestId(assets, chain, owner, kind, recipient, nonce, cipher, publicAmount) {
    const profile = assetChainProfile(chain);
    if (!profile)
        throw new Error("Unsupported asset network.");
    const canonical = profile.canonicalChain === chain;
    const endpoint = canonical ? assets.canonical : assets.satellite;
    const peerEndpoint = profile.bridgeChain === null ? zeroAddress : canonical ? assets.satellite : assets.canonical;
    if (!endpoint || !peerEndpoint)
        throw new Error("The asset endpoints are incomplete.");
    return keccak256(encodeAbiParameters(parseAbiParameters("bytes32,uint256,address,uint256,address,address,address,uint8,address,bytes32,bytes32,uint256"), [
        domain,
        BigInt(chain),
        endpoint,
        BigInt(profile.bridgeChain ?? 0),
        peerEndpoint,
        assets.token,
        owner,
        kind,
        recipient,
        nonce,
        cipher,
        publicAmount,
    ]));
}
