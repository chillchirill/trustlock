import { useCallback, useEffect, useMemo, useState } from "react";
import { ZeroAddress, isAddress } from "ethers";
import { DOUBLE_DEPOSIT_ADDRESS } from "../../config/base";
import { getErc20Contract } from "../../blockchain/contracts";
import { parseAmount } from "../../utils/amounts";
import {
  getDepositRole,
  hasEnoughAllowance,
} from "./depositModel";

export function useAllowances({
  account,
  provider,
  deposits,
  isErc20Create,
  selectedToken,
  selectedTokenAddress,
  initiatorAmount,
}) {
  const [createAllowance, setCreateAllowance] = useState(0n);
  const [depositAllowances, setDepositAllowances] = useState({});

  const createAmount = useMemo(() => {
    try {
      return parseAmount(initiatorAmount, selectedToken.decimals ?? 18);
    } catch {
      return 0n;
    }
  }, [initiatorAmount, selectedToken.decimals]);

  const readAllowance = useCallback(
    async (tokenAddress, owner = account) => {
      if (
        !provider ||
        !owner ||
        !tokenAddress ||
        !isAddress(tokenAddress)
      ) {
        return 0n;
      }

      const token = getErc20Contract(tokenAddress, provider);
      return BigInt(await token.allowance(owner, DOUBLE_DEPOSIT_ADDRESS));
    },
    [account, provider],
  );

  const refreshCreateAllowance = useCallback(async () => {
    setCreateAllowance(0n);
    if (
      !account ||
      !provider ||
      !isErc20Create ||
      !selectedTokenAddress ||
      !isAddress(selectedTokenAddress)
    ) {
      return 0n;
    }

    const allowance = await readAllowance(selectedTokenAddress);
    setCreateAllowance(allowance);
    return allowance;
  }, [
    account,
    isErc20Create,
    provider,
    readAllowance,
    selectedTokenAddress,
  ]);

  const refreshDepositAllowances = useCallback(async () => {
    if (!account || !provider) {
      setDepositAllowances({});
      return {};
    }

    const next = {};
    await Promise.all(
      deposits.map(async (deposit) => {
        const role = getDepositRole(deposit, account);
        if (
          role !== "oponent" ||
          deposit.oponentDeposit ||
          deposit.coin.toLowerCase() === ZeroAddress.toLowerCase()
        ) {
          return;
        }

        next[deposit.index] = await readAllowance(deposit.coin);
      }),
    );

    setDepositAllowances(next);
    return next;
  }, [account, deposits, provider, readAllowance]);

  useEffect(() => {
    refreshCreateAllowance().catch(() => setCreateAllowance(0n));
  }, [refreshCreateAllowance]);

  useEffect(() => {
    refreshDepositAllowances().catch(() => setDepositAllowances({}));
  }, [refreshDepositAllowances]);

  return {
    createAllowance,
    createAmount,
    createNeedsApproval:
      isErc20Create &&
      createAmount > 0n &&
      !hasEnoughAllowance(createAllowance, createAmount),
    depositAllowances,
    readAllowance,
    refreshCreateAllowance,
    refreshDepositAllowances,
    setDepositAllowances,
  };
}
