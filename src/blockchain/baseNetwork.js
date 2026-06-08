import { BASE_CHAIN, BASE_CHAIN_ID, isBaseChain } from "../config/base";

export function normalizeChainId(chainId) {
  return typeof chainId === "string" && chainId.startsWith("0x")
    ? Number.parseInt(chainId, 16)
    : Number(chainId);
}

export async function ensureBaseNetwork(eip1193Provider) {
  if (!eip1193Provider?.request) {
    throw new Error("Wallet provider is not available.");
  }

  const currentChainId = normalizeChainId(
    await eip1193Provider.request({ method: "eth_chainId" }),
  );

  if (isBaseChain(currentChainId)) {
    return BASE_CHAIN_ID;
  }

  try {
    await eip1193Provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: BASE_CHAIN.chainIdHex }],
    });
  } catch (error) {
    if (error?.code !== 4902) {
      throw error;
    }

    await eip1193Provider.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: BASE_CHAIN.chainIdHex,
          chainName: BASE_CHAIN.name,
          nativeCurrency: BASE_CHAIN.nativeCurrency,
          rpcUrls: BASE_CHAIN.rpcUrls,
          blockExplorerUrls: BASE_CHAIN.blockExplorerUrls,
        },
      ],
    });
  }

  return BASE_CHAIN_ID;
}
