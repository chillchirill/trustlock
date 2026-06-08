export const NATIVE_TOKEN_ADDRESS = "0x0000000000000000000000000000000000000000";

export const BASE_TOKENS = [
  {
    id: "ETH",
    symbol: "ETH",
    name: "Ether",
    kind: "native",
    decimals: 18,
    logoURI: "",
    address: NATIVE_TOKEN_ADDRESS,
  },
  {
    id: "USDT",
    symbol: "USDT",
    name: "Tether USD",
    kind: "erc20",
    decimals: 6,
    logoURI:
      "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/assets/0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2/logo.png",
    address: "0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2",
  },
  {
    id: "USDC",
    symbol: "USDC",
    name: "USD Coin",
    kind: "erc20",
    decimals: 6,
    logoURI:
      "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/assets/0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913/logo.png",
    address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  },
  {
    id: "EURC",
    symbol: "EURC",
    name: "Euro Coin",
    kind: "erc20",
    decimals: 6,
    logoURI:
      "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/assets/0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42/logo.png",
    address: "0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42",
  },
  {
    id: "CUSTOM",
    symbol: "CUSTOM",
    name: "Custom ERC-20",
    kind: "custom",
    decimals: null,
    logoURI: "",
    address: "",
  },
];

export function getTokenAddress(token, customAddress = "") {
  if (token.kind === "native") {
    return NATIVE_TOKEN_ADDRESS;
  }

  if (token.kind === "custom") {
    return customAddress;
  }

  return token.address || "";
}

export function findKnownTokenByAddress(address) {
  if (!address) {
    return BASE_TOKENS[0];
  }

  const lowered = address.toLowerCase();
  if (lowered === NATIVE_TOKEN_ADDRESS.toLowerCase()) {
    return BASE_TOKENS[0];
  }

  return (
    BASE_TOKENS.find(
      (token) => token.address && token.address.toLowerCase() === lowered,
    ) || null
  );
}
