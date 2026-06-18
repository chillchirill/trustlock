import EthereumProvider from "@walletconnect/ethereum-provider";
import { BrowserProvider } from "ethers";
import { BASE_CHAIN_ID, BASE_RPC_URL } from "../config/base";
import { ensureBaseNetwork } from "./baseNetwork";

export function getInjectedWalletKey(detail) {
  if (detail?.info?.rdns && detail.info.rdns !== "legacy.window.ethereum") {
    return detail.info.rdns;
  }

  if (detail?.provider?.isMetaMask) {
    return "io.metamask";
  }

  return detail?.info?.uuid || detail?.info?.name || "injected";
}

export function discoverInjectedWallets(onWallets) {
  const wallets = new Map();
  const providersSeen = new WeakSet();

  function addWallet(detail) {
    if (!detail?.provider) {
      return;
    }

    const key = getInjectedWalletKey(detail);
    if (providersSeen.has(detail.provider)) {
      return;
    }

    if (detail.provider.isMetaMask && wallets.has("io.metamask")) {
      return;
    }

    providersSeen.add(detail.provider);
    wallets.set(key, detail);
    onWallets(Array.from(wallets.values()));
  }

  function announce(event) {
    addWallet(event.detail);
  }

  window.addEventListener("eip6963:announceProvider", announce);
  window.dispatchEvent(new Event("eip6963:requestProvider"));

  if (window.ethereum) {
    addWallet({
      info: {
        uuid: "legacy-window-ethereum",
        name: window.ethereum.isMetaMask ? "MetaMask" : "Browser Wallet",
        icon: "",
        rdns: "legacy.window.ethereum",
      },
      provider: window.ethereum,
    });
  }

  return () => window.removeEventListener("eip6963:announceProvider", announce);
}

export async function createWalletConnectProvider() {
  const projectId = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID;
  if (!projectId) {
    throw new Error("WalletConnect is not configured for this deployment.");
  }

  return EthereumProvider.init({
    projectId,
    chains: [BASE_CHAIN_ID],
    rpcMap: {
      [BASE_CHAIN_ID]: BASE_RPC_URL,
    },
    showQrModal: true,
    metadata: {
      name: "TrustLock",
      description: "Two-party ETH and ERC-20 deposit locks on Base Mainnet",
      url: window.location.origin,
      icons: [`${window.location.origin}/favicon.svg`],
    },
  });
}

export async function readWalletConnection(eip1193Provider) {
  const provider = new BrowserProvider(eip1193Provider, "any");
  const signer = await provider.getSigner();
  const network = await provider.getNetwork();

  return {
    eip1193Provider,
    provider,
    signer,
    account: await signer.getAddress(),
    chainId: Number(network.chainId),
  };
}

export async function connectEip1193Provider(eip1193Provider) {
  await eip1193Provider.request({ method: "eth_requestAccounts" });
  await ensureBaseNetwork(eip1193Provider);
  return readWalletConnection(eip1193Provider);
}
