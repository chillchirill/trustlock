import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { BASE_TOKENS } from "../config/tokens";
import {
  connectEip1193Provider,
  createWalletConnectProvider,
  discoverInjectedWallets,
  getInjectedWalletKey,
  readWalletConnection,
} from "../blockchain/wallet";
import { ensureBaseNetwork } from "../blockchain/baseNetwork";
import { extractErrorMessage } from "../utils/amounts";
import { useCreatorAccess } from "../features/access/useCreatorAccess";
import { useAllowances } from "../features/locks/useAllowances";
import { useCreateLock } from "../features/locks/useCreateLock";
import { useDepositFeed } from "../features/locks/useDepositFeed";
import { useLockActions } from "../features/locks/useLockActions";
import ActivityFeed from "../components/ActivityFeed";
import AdminPanel from "../components/AdminPanel";
import CreatorAccessPanel from "../components/CreatorAccessPanel";
import CreateLockPanel from "../components/CreateLockPanel";
import RiskModal from "../components/RiskModal";
import WalletHeader from "../components/WalletHeader";

export default function App() {
  const [wallets, setWallets] = useState([]);
  const [connection, setConnection] = useState(null);
  const [selectedWalletKey, setSelectedWalletKey] = useState("");
  const [walletError, setWalletError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const allowanceApiRef = useRef({
    readAllowance: async () => 0n,
    refreshCreateAllowance: async () => 0n,
  });

  const account = connection?.account || "";
  const provider = connection?.provider || null;
  const walletConnectEnabled = Boolean(
    import.meta.env.VITE_WALLETCONNECT_PROJECT_ID,
  );
  const isAdminRoute =
    window.location.pathname === "/admin" || window.location.hash === "#/admin";

  useEffect(() => discoverInjectedWallets(setWallets), []);

  const { deposits, feedLoading, clearDeposits, loadDeposits } = useDepositFeed({
    account,
    provider,
  });

  const creatorAccessState = useCreatorAccess({
    account,
    connection,
    provider,
    setBusy,
    setMessage,
  });

  const createLockState = useCreateLock({
    account,
    canCreate: creatorAccessState.canCreate,
    connection,
    tokens: BASE_TOKENS,
    setBusy,
    setMessage,
    refreshCreateAllowance: (...args) =>
      allowanceApiRef.current.refreshCreateAllowance(...args),
    readAllowance: (...args) => allowanceApiRef.current.readAllowance(...args),
    loadDeposits,
  });

  const allowanceState = useAllowances({
    account,
    provider,
    deposits,
    isErc20Create: createLockState.isErc20Create,
    selectedToken: createLockState.selectedToken,
    selectedTokenAddress: createLockState.selectedTokenAddress,
    initiatorAmount: createLockState.form.initiatorAmount,
  });

  useEffect(() => {
    allowanceApiRef.current = {
      readAllowance: allowanceState.readAllowance,
      refreshCreateAllowance: allowanceState.refreshCreateAllowance,
    };
  }, [allowanceState.readAllowance, allowanceState.refreshCreateAllowance]);

  const lockActions = useLockActions({
    account,
    connection,
    readAllowance: allowanceState.readAllowance,
    loadDeposits,
    setBusy,
    setMessage,
    setDepositAllowances: allowanceState.setDepositAllowances,
  });

  const resetWalletState = useCallback(() => {
    setConnection(null);
    setMessage("");
    clearDeposits();
    createLockState.clearFormSensitiveState();
    allowanceState.setDepositAllowances({});
  }, [
    allowanceState,
    clearDeposits,
    createLockState,
  ]);

  const connectSelectedProvider = useCallback(async (eip1193Provider) => {
    setWalletError("");
    try {
      const next = await connectEip1193Provider(eip1193Provider);
      setConnection(next);
      setMessage("Wallet connected on Base Mainnet.");
    } catch (error) {
      setWalletError(extractErrorMessage(error));
    }
  }, []);

  async function connectInjectedWallet(wallet) {
    setSelectedWalletKey(getInjectedWalletKey(wallet));
    await connectSelectedProvider(wallet.provider);
  }

  async function connectWalletConnect() {
    setWalletError("");
    try {
      const provider = await createWalletConnectProvider();
      await provider.connect();
      await connectSelectedProvider(provider);
    } catch (error) {
      setWalletError(extractErrorMessage(error));
    }
  }

  useEffect(() => {
    const eip1193 = connection?.eip1193Provider;
    if (!eip1193?.on) {
      return undefined;
    }

    let cancelled = false;

    async function refreshFromWallet() {
      try {
        await ensureBaseNetwork(eip1193);
        const next = await readWalletConnection(eip1193);
        if (!cancelled) {
          setConnection(next);
        }
      } catch (error) {
        if (!cancelled) {
          setWalletError(extractErrorMessage(error));
        }
      }
    }

    function onAccountsChanged(accounts) {
      if (!accounts?.[0]) {
        resetWalletState();
        return;
      }

      refreshFromWallet();
    }

    function onChainChanged() {
      refreshFromWallet();
    }

    function onDisconnect() {
      resetWalletState();
    }

    eip1193.on("accountsChanged", onAccountsChanged);
    eip1193.on("chainChanged", onChainChanged);
    eip1193.on("disconnect", onDisconnect);

    return () => {
      cancelled = true;
      eip1193.removeListener?.("accountsChanged", onAccountsChanged);
      eip1193.removeListener?.("chainChanged", onChainChanged);
      eip1193.removeListener?.("disconnect", onDisconnect);
    };
  }, [connection?.eip1193Provider, resetWalletState]);

  useEffect(() => {
    loadDeposits().catch((error) => setMessage(extractErrorMessage(error)));
  }, [loadDeposits]);

  const handleCreateClick = useCallback(async () => {
    if (allowanceState.createNeedsApproval) {
      await createLockState.approveCreate();
    } else {
      await createLockState.createLock();
    }
  }, [allowanceState.createNeedsApproval, createLockState]);

  const notice = walletError || message;
  const noticeClass = walletError ? "notice danger" : "notice";
  const isOwner =
    Boolean(account && creatorAccessState.owner) &&
    account.toLowerCase() === creatorAccessState.owner.toLowerCase();
  const dismissNotice = useCallback(() => {
    if (walletError) {
      setWalletError("");
    } else {
      setMessage("");
    }
  }, [walletError]);

  const riskModalHandlers = useMemo(
    () => ({
      onCancel: () =>
        createLockState.setRiskModal({
          open: false,
          confirmed: false,
          action: null,
        }),
      onConfirm: createLockState.confirmRiskAndRun,
      onToggleConfirmed: (confirmed) =>
        createLockState.setRiskModal((current) => ({ ...current, confirmed })),
    }),
    [createLockState],
  );

  return (
    <main className="app-shell">
      <WalletHeader
        account={account}
        wallets={wallets}
        selectedWalletKey={selectedWalletKey}
        walletConnectEnabled={walletConnectEnabled}
        onConnectInjected={connectInjectedWallet}
        onConnectWalletConnect={connectWalletConnect}
      />

      {notice && (
        <div className={noticeClass}>
          <span>{notice}</span>
          <button
            type="button"
            className="notice-close"
            aria-label="Dismiss notification"
            onClick={dismissNotice}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {isAdminRoute ? (
        !account ? (
          <section className="admin-panel">
            <span className="micro-label">Admin</span>
            <h1>Connect owner wallet</h1>
          </section>
        ) : !isOwner ? (
          <section className="admin-panel">
            <span className="micro-label">Admin</span>
            <h1>Owner wallet required</h1>
            <p>Admin is available only for owner wallet.</p>
          </section>
        ) : (
          <AdminPanel
            busy={busy}
            owner={creatorAccessState.owner}
            prices={creatorAccessState.prices}
            onUpdatePrice={creatorAccessState.updateAccessPrice}
          />
        )
      ) : (
        <>
          {account && !creatorAccessState.canCreate && (
            <CreatorAccessPanel
              busy={busy}
              loading={creatorAccessState.creatorAccessLoading}
              paymentNeedsApproval={creatorAccessState.paymentNeedsApproval}
              prices={creatorAccessState.prices}
              selectedPaymentToken={creatorAccessState.selectedPaymentToken}
              selectedPaymentTokenId={creatorAccessState.selectedPaymentTokenId}
              selectedPrice={creatorAccessState.selectedPrice}
              onApprove={creatorAccessState.approvePayment}
              onPay={creatorAccessState.payForAccess}
              onSelectToken={creatorAccessState.setSelectedPaymentToken}
            />
          )}

          <CreateLockPanel
            account={account}
            busy={busy}
            canCreate={creatorAccessState.canCreate}
            createNeedsApproval={allowanceState.createNeedsApproval}
            form={createLockState.form}
            isErc20Create={createLockState.isErc20Create}
            selectedToken={createLockState.selectedToken}
            selectedTokenAddress={createLockState.selectedTokenAddress}
            tokens={BASE_TOKENS}
            onSubmit={handleCreateClick}
            onUpdateForm={createLockState.updateForm}
          />

          <ActivityFeed
            account={account}
            allowances={allowanceState.depositAllowances}
            busy={busy}
            deposits={deposits}
            feedLoading={feedLoading}
            onAgreeWithdraw={lockActions.agreeWithdraw}
            onApprove={lockActions.approveOpponentDeposit}
            onDeposit={lockActions.depositAsOpponent}
            onRefresh={loadDeposits}
            onWithdraw={lockActions.withdrawBoth}
          />
        </>
      )}

      <RiskModal
        open={createLockState.riskModal.open}
        confirmed={createLockState.riskModal.confirmed}
        {...riskModalHandlers}
      />
    </main>
  );
}
