import { formatUnits, parseUnits } from "ethers";

export function parseAmount(value, decimals) {
  const normalized = String(value || "").trim().replace(",", ".");
  if (!normalized) {
    throw new Error("Amount is required.");
  }

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    throw new Error("Amount must be a positive number.");
  }

  const parsed = parseUnits(normalized, decimals);
  if (parsed <= 0n) {
    throw new Error("Amount must be greater than zero.");
  }

  return parsed;
}

export function formatAmount(value, decimals, symbol = "") {
  const raw = formatUnits(BigInt(value || 0), decimals);
  const [whole, fraction = ""] = raw.split(".");
  const compactFraction = fraction.replace(/0+$/, "");
  const maxFraction = decimals <= 6 ? 6 : 8;
  const sliced = compactFraction.slice(0, maxFraction);
  const formattedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const result = sliced ? `${formattedWhole}.${sliced}` : formattedWhole;

  return symbol ? `${result} ${symbol}` : result;
}

export function shortenAddress(address) {
  if (!address) {
    return "";
  }

  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function extractErrorMessage(error) {
  return error?.reason || error?.shortMessage || error?.message || String(error);
}
