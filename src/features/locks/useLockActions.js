import { useCallback } from "react";
import { ZeroAddress } from "ethers";
import { DOUBLE_DEPOSIT_ADDRESS } from "../../config/base";
import {
  assertContractCode,
  assertSufficientAllowance,
  getErc20Contract,
  getWritableDoubleDeposit,
} from "../../blockchain/contracts";
import { extractErrorMessage, formatAmount } from "../../utils/amounts";

export function useLockActions({
  account,
  connection,
  readAllowance,
  loadDeposits,
  setBusy,
  setMessage,
  setDepositAllowances,
}) {
  const requireReady = useCallback(async () => {
    if (!connection?.signer || !connection?.provider || !account) {
      throw new Error("Connect a wallet before continuing.");
    }

    await assertContractCode(
      connection.provider,
      DOUBLE_DEPOSIT_ADDRESS,
      "TrustLock",
    );
  }, [account, connection?.provider, connection?.signer]);

  const approveOpponentDeposit = useCallback(
    async (deposit) => {
      setBusy(true);
      setMessage("");
      try {
        await requireReady();
        await assertContractCode(connection.provider, deposit.coin, "ERC-20");
        const token = getErc20Contract(deposit.coin, connection.signer);
        const tx = await token.approve(
          DOUBLE_DEPOSIT_ADDRESS,
          deposit.plannedAmountOponent,
        );
        setMessage("Opponent deposit approval sent. Waiting for confirmation...");
        await tx.wait();
        const freshAllowance = await readAllowance(deposit.coin);
        setDepositAllowances((current) => ({
          ...current,
          [deposit.index]: freshAllowance,
        }));
        setMessage("Approval confirmed. You can now make the deposit.");
      } catch (error) {
        setMessage(extractErrorMessage(error));
      } finally {
        setBusy(false);
      }
    },
    [
      connection?.provider,
      connection?.signer,
      readAllowance,
      requireReady,
      setBusy,
      setDepositAllowances,
      setMessage,
    ],
  );

  const depositAsOpponent = useCallback(
    async (deposit) => {
      setBusy(true);
      setMessage("");
      try {
        await requireReady();
        const doubleDeposit = getWritableDoubleDeposit(connection.signer);
        let tx;

        if (deposit.coin.toLowerCase() === ZeroAddress.toLowerCase()) {
          tx = await doubleDeposit.oponentDepositEth(deposit.index, {
            value: deposit.plannedAmountOponent,
          });
        } else {
          await assertContractCode(connection.provider, deposit.coin, "ERC-20");
          const token = getErc20Contract(deposit.coin, connection.provider);
          const [freshAllowance, symbol, decimals] = await Promise.all([
            token.allowance(account, DOUBLE_DEPOSIT_ADDRESS),
            token.symbol().catch(() => "ERC-20"),
            token.decimals().catch(() => 18),
          ]);

          setDepositAllowances((current) => ({
            ...current,
            [deposit.index]: BigInt(freshAllowance),
          }));
          assertSufficientAllowance({
            allowance: freshAllowance,
            amount: deposit.plannedAmountOponent,
            currentLabel: `current ${formatAmount(
              freshAllowance,
              Number(decimals),
              symbol,
            )}`,
            requiredLabel: `required ${formatAmount(
              deposit.plannedAmountOponent,
              Number(decimals),
              symbol,
            )}`,
          });
          tx = await doubleDeposit.oponentDepositErc20(deposit.index);
        }

        setMessage("Opponent deposit sent. Waiting for confirmation...");
        await tx.wait();
        await loadDeposits();
        setMessage("Deposit completed.");
      } catch (error) {
        setMessage(extractErrorMessage(error));
      } finally {
        setBusy(false);
      }
    },
    [
      account,
      connection?.provider,
      connection?.signer,
      loadDeposits,
      requireReady,
      setBusy,
      setDepositAllowances,
      setMessage,
    ],
  );

  const withdrawBoth = useCallback(
    async (deposit) => {
      setBusy(true);
      setMessage("");
      try {
        await requireReady();
        const doubleDeposit = getWritableDoubleDeposit(connection.signer);
        const tx = await doubleDeposit.withdrawBoth(deposit.index);
        setMessage("Withdraw transaction sent. Waiting for confirmation...");
        await tx.wait();
        await loadDeposits();
        setMessage("Funds returned to the participants.");
      } catch (error) {
        setMessage(extractErrorMessage(error));
      } finally {
        setBusy(false);
      }
    },
    [connection?.signer, loadDeposits, requireReady, setBusy, setMessage],
  );

  const agreeWithdraw = useCallback(
    async (deposit, action) => {
      setBusy(true);
      setMessage("");
      try {
        await requireReady();
        const doubleDeposit = getWritableDoubleDeposit(connection.signer);
        const tx = await doubleDeposit.agreeWithdraw(deposit.index, action);
        setMessage(
          action
            ? "Withdraw approval sent. Waiting for confirmation..."
            : "Withdraw approval cancellation sent. Waiting for confirmation...",
        );
        await tx.wait();
        await loadDeposits();
        setMessage(
          action ? "Withdraw approval confirmed." : "Withdraw approval cancelled.",
        );
      } catch (error) {
        setMessage(extractErrorMessage(error));
      } finally {
        setBusy(false);
      }
    },
    [connection?.signer, loadDeposits, requireReady, setBusy, setMessage],
  );

  return {
    agreeWithdraw,
    approveOpponentDeposit,
    depositAsOpponent,
    withdrawBoth,
  };
}
