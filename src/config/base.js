import deployment from "../../deployments/base/DoubleDeposit.address.json";
import creatorAccessDeployment from "../../deployments/base/CreatorAccess.address.json";

export const BASE_CHAIN_ID = Number(import.meta.env.VITE_BASE_CHAIN_ID || 8453);
export const BASE_CHAIN_ID_HEX =
  import.meta.env.VITE_BASE_CHAIN_ID_HEX || "0x2105";
export const BASE_RPC_URL =
  import.meta.env.VITE_BASE_RPC_URL || "https://mainnet.base.org";
export const BASE_EXPLORER_URL =
  import.meta.env.VITE_BASE_EXPLORER_URL || "https://base.blockscout.com";
export const BASE_CHAIN_NAME =
  import.meta.env.VITE_BASE_CHAIN_NAME || "Base Mainnet";
export const DOUBLE_DEPOSIT_ADDRESS =
  import.meta.env.VITE_DOUBLE_DEPOSIT_ADDRESS || deployment.address;
export const CREATOR_ACCESS_ADDRESS =
  import.meta.env.VITE_CREATOR_ACCESS_ADDRESS || creatorAccessDeployment.address;

export const TRUSTLOCK_START_BLOCK = Number(
  import.meta.env.VITE_TRUSTLOCK_START_BLOCK ||
    deployment.deploymentBlock ||
    0,
);

export const BASE_CHAIN = {
  chainId: BASE_CHAIN_ID,
  chainIdHex: BASE_CHAIN_ID_HEX,
  name: BASE_CHAIN_NAME,
  rpcUrls: [BASE_RPC_URL],
  nativeCurrency: {
    name: "Ether",
    symbol: "ETH",
    decimals: 18,
  },
  blockExplorerUrls: BASE_EXPLORER_URL ? [BASE_EXPLORER_URL] : [],
};

export function isBaseChain(chainId) {
  return Number(chainId) === BASE_CHAIN_ID;
}
