import { useCallback, useEffect, useMemo, useState } from "react";
import { isAddress, parseUnits } from "ethers";
import { CREATOR_ACCESS_ADDRESS } from "../../config/base";
import { BASE_TOKENS, getTokenAddress } from "../../config/tokens";
import {
  assertContractCode,
  assertSufficientAllowance,
  getErc20Contract,
  getReadOnlyCreatorAccess,
  getWritableCreatorAccess,
} from "../../blockchain/contracts";
import { extractErrorMessage, formatAmount } from "../../utils/amounts";

const PAYMENT_TOKEN_IDS = ["ETH", "USDT", "USDC", "EURC"];

export const ACCESS_PAYMENT_TOKENS = BASE_TOKENS.filter((token) =>
  PAYMENT_TOKEN_IDS.includes(token.id),
);

const EMPTY_PRICES = {
  ETH: 0n,
  USDT: 0n,
  USDC: 0n,
  EURC: 0n,
};

function normalizePrices(result) {
  return {
    ETH: BigInt(result?.eth ?? result?.[0] ?? 0),
    USDT: BigInt(result?.usdtAmount ?? result?.[1] ?? 0),
    USDC: BigInt(result?.usdcAmount ?? result?.[2] ?? 0),
    EURC: BigInt(result?.eurcAmount ?? result?.[3] ?? 0),
  };
}

function setterForToken(tokenId) {
  return {
    ETH: "setEthPrice",
    USDT: "setUsdtPrice",
    USDC: "setUsdcPrice",
    EURC: "setEurcPrice",
  }[tokenId];
}

function parsePriceAmount(value, decimals) {
  const normalized = String(value || "").trim().replace(",", ".");
  if (!normalized) {
    throw new Error("Amount is required.");
  }

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    throw new Error("Amount must be a positive number.");
  }

  return parseUnits(normalized, decimals);
}

export function useCreatorAccess({
  account,
  connection,
  provider,
  setBusy,
  setMessage,
}) {
  const [creatorAccessLoading, setCreatorAccessLoading] = useState(false);
  const [canCreate, setCanCreate] = useState(false);
  const [owner, setOwner] = useState("");
  const [prices, setPrices] = useState(EMPTY_PRICES);
  const [selectedPaymentTokenId, setSelectedPaymentToken] = useState("ETH");
  const [paymentAllowance, setPaymentAllowance] = useState(0n);

  const selectedPaymentToken = useMemo(
    () =>
      ACCESS_PAYMENT_TOKENS.find(
        (token) => token.id === selectedPaymentTokenId,
      ) || ACCESS_PAYMENT_TOKENS[0],
    [selectedPaymentTokenId],
  );

  const selectedPrice = prices[selectedPaymentToken.id] || 0n;
  const isPaymentErc20 = selectedPaymentToken.kind !== "native";
  const selectedPaymentTokenAddress = getTokenAddress(selectedPaymentToken);
  const paymentNeedsApproval =
    isPaymentErc20 && selectedPrice > 0n && paymentAllowance < selectedPrice;

  const refreshPaymentAllowance = useCallback(async () => {
    setPaymentAllowance(0n);
    if (
      !account ||
      !provider ||
      !isPaymentErc20 ||
      !isAddress(selectedPaymentTokenAddress)
    ) {
      return 0n;
    }

    const token = getErc20Contract(selectedPaymentTokenAddress, provider);
    const allowance = BigInt(
      await token.allowance(account, CREATOR_ACCESS_ADDRESS),
    );
    setPaymentAllowance(allowance);
    return allowance;
  }, [
    account,
    isPaymentErc20,
    provider,
    selectedPaymentTokenAddress,
  ]);

  const refreshCreatorAccess = useCallback(async () => {
    setCanCreate(false);
    if (!provider) {
      setOwner("");
      setPrices(EMPTY_PRICES);
      return;
    }

    setCreatorAccessLoading(true);
    try {
      await assertContractCode(provider, CREATOR_ACCESS_ADDRESS, "CreatorAccess");
      const creatorAccess = getReadOnlyCreatorAccess(provider);
      const [nextOwner, nextPrices, nextCanCreate] = await Promise.all([
        creatorAccess.owner(),
        creatorAccess.getPrices(),
        account ? creatorAccess.canCreate(account) : false,
      ]);

      setOwner(nextOwner);
      setPrices(normalizePrices(nextPrices));
      setCanCreate(Boolean(nextCanCreate));
    } finally {
      setCreatorAccessLoading(false);
    }
  }, [account, provider]);

  useEffect(() => {
    refreshCreatorAccess().catch((error) => {
      setOwner("");
      setPrices(EMPTY_PRICES);
      setCanCreate(false);
      setMessage(extractErrorMessage(error));
    });
  }, [refreshCreatorAccess, setMessage]);

  useEffect(() => {
    refreshPaymentAllowance().catch(() => setPaymentAllowance(0n));
  }, [refreshPaymentAllowance]);

  const requireReady = useCallback(async () => {
    if (!connection?.signer || !connection?.provider || !account) {
      throw new Error("Connect a wallet before continuing.");
    }

    await assertContractCode(
      connection.provider,
      CREATOR_ACCESS_ADDRESS,
      "CreatorAccess",
    );
  }, [account, connection?.provider, connection?.signer]);

  const approvePayment = useCallback(async () => {
    setBusy(true);
    setMessage("");
    try {
      await requireReady();
      if (!isPaymentErc20 || !isAddress(selectedPaymentTokenAddress)) {
        throw new Error("Select an ERC-20 access payment token.");
      }

      if (selectedPrice <= 0n) {
        throw new Error("Access fee is not configured.");
      }

      await assertContractCode(
        connection.provider,
        selectedPaymentTokenAddress,
        selectedPaymentToken.symbol,
      );
      const token = getErc20Contract(selectedPaymentTokenAddress, connection.signer);
      const tx = await token.approve(CREATOR_ACCESS_ADDRESS, selectedPrice);
      setMessage("Access fee approval sent. Waiting for confirmation...");
      await tx.wait();
      const freshAllowance = await refreshPaymentAllowance();
      assertSufficientAllowance({
        allowance: freshAllowance,
        amount: selectedPrice,
        currentLabel: `current ${formatAmount(
          freshAllowance,
          selectedPaymentToken.decimals,
          selectedPaymentToken.symbol,
        )}`,
        requiredLabel: `required ${formatAmount(
          selectedPrice,
          selectedPaymentToken.decimals,
          selectedPaymentToken.symbol,
        )}`,
      });
      setMessage("Approval confirmed. You can now pay for creator access.");
    } catch (error) {
      setMessage(extractErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }, [
    connection?.provider,
    connection?.signer,
    isPaymentErc20,
    refreshPaymentAllowance,
    requireReady,
    selectedPaymentToken.decimals,
    selectedPaymentToken.symbol,
    selectedPaymentTokenAddress,
    selectedPrice,
    setBusy,
    setMessage,
  ]);

  const payForAccess = useCallback(async () => {
    setBusy(true);
    setMessage("");
    try {
      await requireReady();
      if (selectedPrice <= 0n) {
        throw new Error("Access fee is not configured.");
      }

      const creatorAccess = getWritableCreatorAccess(connection.signer);
      let tx;
      if (selectedPaymentToken.kind === "native") {
        tx = await creatorAccess.payEth({ value: selectedPrice });
      } else {
        const freshAllowance = await refreshPaymentAllowance();
        assertSufficientAllowance({
          allowance: freshAllowance,
          amount: selectedPrice,
          currentLabel: `current ${formatAmount(
            freshAllowance,
            selectedPaymentToken.decimals,
            selectedPaymentToken.symbol,
          )}`,
          requiredLabel: `required ${formatAmount(
            selectedPrice,
            selectedPaymentToken.decimals,
            selectedPaymentToken.symbol,
          )}`,
        });
        tx = await creatorAccess.payErc20(selectedPaymentTokenAddress);
      }

      setMessage("Access payment sent. Waiting for confirmation...");
      await tx.wait();
      await refreshCreatorAccess();
      await refreshPaymentAllowance();
      setMessage("Creator access unlocked.");
    } catch (error) {
      setMessage(extractErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }, [
    connection?.signer,
    refreshCreatorAccess,
    refreshPaymentAllowance,
    requireReady,
    selectedPaymentToken.decimals,
    selectedPaymentToken.kind,
    selectedPaymentToken.symbol,
    selectedPaymentTokenAddress,
    selectedPrice,
    setBusy,
    setMessage,
  ]);

  const updateAccessPrice = useCallback(
    async (tokenId, value) => {
      setBusy(true);
      setMessage("");
      try {
        await requireReady();
        if (account?.toLowerCase() !== owner?.toLowerCase()) {
          throw new Error("Admin is available only for owner wallet.");
        }

        const token = ACCESS_PAYMENT_TOKENS.find((item) => item.id === tokenId);
        const method = setterForToken(tokenId);
        if (!token || !method) {
          throw new Error("Unsupported access fee token.");
        }

        const parsed = parsePriceAmount(value, token.decimals);
        const creatorAccess = getWritableCreatorAccess(connection.signer);
        const tx = await creatorAccess[method](parsed);
        setMessage("Access price update sent. Waiting for confirmation...");
        await tx.wait();
        await refreshCreatorAccess();
        setMessage("Access price updated.");
      } catch (error) {
        setMessage(extractErrorMessage(error));
      } finally {
        setBusy(false);
      }
    },
    [
      account,
      connection?.signer,
      owner,
      refreshCreatorAccess,
      requireReady,
      setBusy,
      setMessage,
    ],
  );

  return {
    creatorAccessLoading,
    canCreate,
    owner,
    prices,
    selectedPaymentToken,
    selectedPaymentTokenId,
    selectedPrice,
    paymentAllowance,
    paymentNeedsApproval,
    setSelectedPaymentToken,
    approvePayment,
    payForAccess,
    refreshCreatorAccess,
    refreshPaymentAllowance,
    updateAccessPrice,
  };
}
