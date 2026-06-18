import { useCallback, useEffect, useMemo, useState } from "react";
import { isAddress } from "ethers";
import { DOUBLE_DEPOSIT_ADDRESS } from "../../config/base";
import {
  assertContractCode,
  assertSufficientAllowance,
  getErc20Contract,
  getWritableDoubleDeposit,
} from "../../blockchain/contracts";
import { getTokenAddress } from "../../config/tokens";
import { extractErrorMessage, formatAmount, parseAmount } from "../../utils/amounts";
import { shouldWarnForOpponentCode } from "./depositModel";

export function useCreateLock({
  account,
  canCreate,
  connection,
  tokens,
  setBusy,
  setMessage,
  refreshCreateAllowance,
  readAllowance,
  loadDeposits,
}) {
  const [form, setForm] = useState({
    tokenId: "ETH",
    opponent: "",
    initiatorAmount: "",
    opponentAmount: "",
    customAddress: "",
    oponentCanControl: false,
  });
  const [customToken, setCustomToken] = useState(null);
  const [riskModal, setRiskModal] = useState({
    open: false,
    confirmed: false,
    action: null,
  });

  const selectedBaseToken =
    tokens.find((token) => token.id === form.tokenId) || tokens[0];
  const selectedToken =
    customToken && form.tokenId === "CUSTOM" ? customToken : selectedBaseToken;
  const selectedTokenAddress = getTokenAddress(
    selectedBaseToken,
    form.customAddress,
  );
  const isErc20Create = selectedToken.kind !== "native";

  const updateForm = useCallback((key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  }, []);

  const clearFormSensitiveState = useCallback(() => {
    setCustomToken(null);
    setRiskModal({ open: false, confirmed: false, action: null });
  }, []);

  const requireReady = useCallback(async () => {
    if (!connection?.signer || !connection?.provider || !account) {
      throw new Error("Connect a wallet before continuing.");
    }

    if (!canCreate) {
      throw new Error("Pay the creator access fee before creating a lock.");
    }

    await assertContractCode(
      connection.provider,
      DOUBLE_DEPOSIT_ADDRESS,
      "TrustLock",
    );
  }, [account, canCreate, connection?.provider, connection?.signer]);

  const requireTokenDecimals = useCallback(() => {
    if (selectedToken.decimals === null || selectedToken.decimals === undefined) {
      throw new Error(
        "Wait for ERC-20 metadata to load or enter a valid token contract address.",
      );
    }

    return selectedToken.decimals;
  }, [selectedToken.decimals]);

  const readCustomToken = useCallback(async () => {
    setCustomToken(null);
    if (
      form.tokenId !== "CUSTOM" ||
      !connection?.provider ||
      !isAddress(form.customAddress)
    ) {
      return;
    }

    await assertContractCode(
      connection.provider,
      form.customAddress,
      "Custom ERC-20",
    );
    const token = getErc20Contract(form.customAddress, connection.provider);
    const [name, symbol, decimals] = await Promise.all([
      token.name(),
      token.symbol(),
      token.decimals(),
    ]);

    setCustomToken({
      id: "CUSTOM",
      kind: "custom",
      address: form.customAddress,
      name,
      symbol,
      decimals: Number(decimals),
      logoURI: "",
    });
  }, [connection?.provider, form.customAddress, form.tokenId]);

  useEffect(() => {
    if (
      form.tokenId !== "CUSTOM" ||
      !form.customAddress ||
      !isAddress(form.customAddress)
    ) {
      setCustomToken(null);
      return;
    }

    readCustomToken().catch((error) => setMessage(extractErrorMessage(error)));
  }, [form.customAddress, form.tokenId, readCustomToken, setMessage]);

  const makeAllowanceLabels = useCallback((current, required, decimals, symbol) => {
    return {
      currentLabel: `current ${formatAmount(current, decimals, symbol)}`,
      requiredLabel: `required ${formatAmount(required, decimals, symbol)}`,
    };
  }, []);

  const approveCreate = useCallback(async () => {
    setBusy(true);
    setMessage("");
    try {
      await requireReady();
      if (!isAddress(selectedTokenAddress)) {
        throw new Error("Enter a valid ERC-20 token address.");
      }

      const decimals = requireTokenDecimals();
      const amount = parseAmount(form.initiatorAmount, decimals);
      await assertContractCode(
        connection.provider,
        selectedTokenAddress,
        selectedToken.symbol,
      );
      const token = getErc20Contract(selectedTokenAddress, connection.signer);
      const tx = await token.approve(DOUBLE_DEPOSIT_ADDRESS, amount);
      setMessage("Approval sent. Waiting for confirmation...");
      await tx.wait();
      const freshAllowance = await readAllowance(selectedTokenAddress);
      assertSufficientAllowance({
        allowance: freshAllowance,
        amount,
        ...makeAllowanceLabels(
          freshAllowance,
          amount,
          decimals,
          selectedToken.symbol,
        ),
      });
      await refreshCreateAllowance();
      setMessage("Approval confirmed. You can now create the ERC-20 lock.");
    } catch (error) {
      setMessage(extractErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }, [
    connection?.provider,
    connection?.signer,
    form.initiatorAmount,
    makeAllowanceLabels,
    readAllowance,
    refreshCreateAllowance,
    requireReady,
    requireTokenDecimals,
    selectedToken.symbol,
    selectedTokenAddress,
    setBusy,
    setMessage,
  ]);

  const ensureOpponentRiskAccepted = useCallback(
    async (action) => {
      const code = await connection.provider.getCode(form.opponent);
      if (shouldWarnForOpponentCode(code)) {
        setRiskModal({ open: true, confirmed: false, action });
        return false;
      }

      return true;
    },
    [connection?.provider, form.opponent],
  );

  const createLock = useCallback(
    async ({ riskAccepted = false } = {}) => {
      setBusy(true);
      setMessage("");
      try {
        await requireReady();
        if (!isAddress(form.opponent)) {
          throw new Error("Enter a valid opponent address.");
        }

        const decimals = selectedToken.kind === "native" ? 18 : requireTokenDecimals();
        const initiatorAmount = parseAmount(form.initiatorAmount, decimals);
        const opponentAmount = parseAmount(form.opponentAmount, decimals);

        if (!riskAccepted) {
          const accepted = await ensureOpponentRiskAccepted(() =>
            createLock({ riskAccepted: true }),
          );
          if (!accepted) {
            return;
          }
        }

        const doubleDeposit = getWritableDoubleDeposit(connection.signer);
        let tx;

        if (selectedToken.kind === "native") {
          tx = await doubleDeposit.createEth(
            form.opponent,
            opponentAmount,
            form.oponentCanControl,
            {
              value: initiatorAmount,
            },
          );
        } else {
          if (!isAddress(selectedTokenAddress)) {
            throw new Error("Enter a valid ERC-20 token address.");
          }

          await assertContractCode(
            connection.provider,
            selectedTokenAddress,
            selectedToken.symbol,
          );
          const freshAllowance = await readAllowance(selectedTokenAddress);
          assertSufficientAllowance({
            allowance: freshAllowance,
            amount: initiatorAmount,
            ...makeAllowanceLabels(
              freshAllowance,
              initiatorAmount,
              decimals,
              selectedToken.symbol,
            ),
          });
          tx = await doubleDeposit.createErc20(
            selectedTokenAddress,
            form.opponent,
            initiatorAmount,
            opponentAmount,
            form.oponentCanControl,
          );
        }

        setMessage("Create transaction sent. Waiting for confirmation...");
        await tx.wait();
        setForm((current) => ({
          ...current,
          opponent: "",
          initiatorAmount: "",
          opponentAmount: "",
          oponentCanControl: false,
        }));
        await refreshCreateAllowance();
        await loadDeposits();
        setMessage("TrustLock created.");
      } catch (error) {
        setMessage(extractErrorMessage(error));
      } finally {
        setBusy(false);
      }
    },
    [
      connection?.provider,
      connection?.signer,
      ensureOpponentRiskAccepted,
      form.initiatorAmount,
      form.oponentCanControl,
      form.opponent,
      form.opponentAmount,
      loadDeposits,
      makeAllowanceLabels,
      readAllowance,
      refreshCreateAllowance,
      requireReady,
      requireTokenDecimals,
      selectedToken.kind,
      selectedToken.symbol,
      selectedTokenAddress,
      setBusy,
      setMessage,
    ],
  );

  const confirmRiskAndRun = useCallback(async () => {
    if (!riskModal.confirmed || !riskModal.action) {
      return;
    }

    const action = riskModal.action;
    setRiskModal({ open: false, confirmed: false, action: null });
    await action();
  }, [riskModal.action, riskModal.confirmed]);

  return {
    form,
    customToken,
    selectedToken,
    selectedTokenAddress,
    isErc20Create,
    riskModal,
    approveCreate,
    clearFormSensitiveState,
    confirmRiskAndRun,
    createLock,
    setRiskModal,
    updateForm,
  };
}
