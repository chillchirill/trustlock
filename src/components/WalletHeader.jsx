import { ChevronDown, Copy, Wallet } from "lucide-react";
import { BASE_CHAIN } from "../config/base";
import { getInjectedWalletKey } from "../blockchain/wallet";
import { shortenAddress } from "../utils/amounts";

export default function WalletHeader({
  account,
  wallets,
  selectedWalletKey,
  walletConnectEnabled,
  onConnectInjected,
  onConnectWalletConnect,
}) {
  return (
    <header className="wallet-header">
      <div className="brand-copy">
        <span className="micro-label">TrustLock</span>
        <strong>Secure deposit feed</strong>
      </div>

      <div className="header-spacer" />

      <div className="base-status" aria-label="Network">
        <span>Network</span>
        <strong>{BASE_CHAIN.name}</strong>
      </div>

      <div className="connect-cluster">
        {account ? (
          <div className="account-card">
            <span>Connected wallet</span>
            <strong>
              <Copy size={15} />
              {shortenAddress(account)}
            </strong>
          </div>
        ) : (
          <div className="wallet-menu">
            <button type="button" className="connect-button">
              <Wallet size={18} />
              Connect
              <ChevronDown size={16} />
            </button>
            <div className="wallet-popover">
              {wallets.map((wallet) => {
                const key = getInjectedWalletKey(wallet);
                return (
                  <button
                    type="button"
                    className={
                      selectedWalletKey === key
                        ? "wallet-option active"
                        : "wallet-option"
                    }
                    key={key}
                    onClick={() => onConnectInjected(wallet)}
                  >
                    <Wallet size={17} />
                    {wallet.info?.name || "Injected wallet"}
                  </button>
                );
              })}
              {walletConnectEnabled && (
                <button
                  type="button"
                  className="wallet-option"
                  onClick={onConnectWalletConnect}
                >
                  <Wallet size={17} />
                  WalletConnect
                </button>
              )}
              {!wallets.length && !walletConnectEnabled && (
                <span className="wallet-empty">No wallet detected</span>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
