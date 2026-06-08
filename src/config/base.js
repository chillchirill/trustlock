import deployment from "../../deployments/base/DoubleDeposit.address.json";

export const BASE_CHAIN_ID = 8453;
export const BASE_CHAIN_ID_HEX = "0x2105";
export const BASE_RPC_URL =
  import.meta.env.VITE_BASE_RPC_URL || "https://mainnet.base.org";
export const BASE_EXPLORER_URL = "https://base.blockscout.com";
export const DOUBLE_DEPOSIT_ADDRESS =
  "0x919C3Ae408cdEDeBe955CF29D9eD6E7ef6Cb63B8";

export const TRUSTLOCK_START_BLOCK = Number(
  import.meta.env.VITE_TRUSTLOCK_START_BLOCK ||
    deployment.deploymentBlock ||
    0,
);

export const BASE_CHAIN = {
  chainId: BASE_CHAIN_ID,
  chainIdHex: BASE_CHAIN_ID_HEX,
  name: "Base Mainnet",
  rpcUrls: [BASE_RPC_URL],
  nativeCurrency: {
    name: "Ether",
    symbol: "ETH",
    decimals: 18,
  },
  blockExplorerUrls: [BASE_EXPLORER_URL],
};

export function isBaseChain(chainId) {
  return Number(chainId) === BASE_CHAIN_ID;
}
