import { Contract, isAddress } from "ethers";
import { CREATOR_ACCESS_ADDRESS, DOUBLE_DEPOSIT_ADDRESS } from "../config/base";
import {
  CREATOR_ACCESS_ABI,
  DOUBLE_DEPOSIT_ABI,
  ERC20_ABI,
} from "../contracts/abi";

export const MISSING_CONTRACT_CODE_MESSAGE =
  "The TrustLock contract was not found on Base Mainnet at the configured address.";

export function getReadOnlyDoubleDeposit(provider) {
  return new Contract(DOUBLE_DEPOSIT_ADDRESS, DOUBLE_DEPOSIT_ABI, provider);
}

export function getWritableDoubleDeposit(signer) {
  return new Contract(DOUBLE_DEPOSIT_ADDRESS, DOUBLE_DEPOSIT_ABI, signer);
}

export function getReadOnlyCreatorAccess(provider) {
  return new Contract(CREATOR_ACCESS_ADDRESS, CREATOR_ACCESS_ABI, provider);
}

export function getWritableCreatorAccess(signer) {
  return new Contract(CREATOR_ACCESS_ADDRESS, CREATOR_ACCESS_ABI, signer);
}

export function getErc20Contract(address, providerOrSigner) {
  return new Contract(address, ERC20_ABI, providerOrSigner);
}

export function hasContractCode(code) {
  return Boolean(code && code !== "0x");
}

export async function assertContractCode(provider, address, label = "contract") {
  if (!provider) {
    throw new Error("Wallet provider is not connected.");
  }

  if (!address || !isAddress(address)) {
    throw new Error(`${label} has an invalid contract address.`);
  }

  const code = await provider.getCode(address);
  if (!hasContractCode(code)) {
    throw new Error(
      label === "TrustLock"
        ? MISSING_CONTRACT_CODE_MESSAGE
        : `${label} contract code was not found on Base Mainnet.`,
    );
  }

  return code;
}

export function assertSufficientAllowance({
  allowance,
  amount,
  currentLabel = "current",
  requiredLabel = "required",
}) {
  const current = BigInt(allowance || 0);
  const required = BigInt(amount || 0);

  if (current < required) {
    throw new Error(
      `Insufficient allowance: ${currentLabel}, ${requiredLabel}. Approve TrustLock first.`,
    );
  }

  return true;
}
