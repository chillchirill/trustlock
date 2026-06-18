import { Lock, RefreshCw, ShieldCheck } from "lucide-react";
import { getTokenAddress } from "../config/tokens";
import { shortenAddress } from "../utils/amounts";
import TokenIcon from "./TokenIcon";

export default function CreateLockPanel({
  account,
  busy,
  canCreate,
  createNeedsApproval,
  form,
  isErc20Create,
  selectedToken,
  selectedTokenAddress,
  tokens,
  onSubmit,
  onUpdateForm,
}) {
  return (
    <section className="create-panel" aria-labelledby="create-title">
      <div className="section-title">
        <div>
          <span className="micro-label">New lock</span>
          <h1 id="create-title">Create TrustLock</h1>
        </div>
        <div className="selected-asset">
          <TokenIcon token={selectedToken} size="lg" />
          <div>
            <strong>{selectedToken.symbol}</strong>
            <span>{selectedToken.kind === "native" ? "Coin" : "ERC-20"}</span>
          </div>
        </div>
      </div>

      <div className="token-rail" role="list" aria-label="Asset selector">
        {tokens.map((token) => {
          const tokenAddress = getTokenAddress(token, form.customAddress);
          return (
            <button
              type="button"
              className={
                form.tokenId === token.id ? "token-tile active" : "token-tile"
              }
              key={token.id}
              onClick={() => onUpdateForm("tokenId", token.id)}
              role="listitem"
            >
              <TokenIcon token={token} />
              <span>
                <strong>{token.symbol}</strong>
                <small>
                  {token.kind === "native"
                    ? "Coin"
                    : tokenAddress
                      ? shortenAddress(tokenAddress)
                      : "Custom"}
                </small>
              </span>
            </button>
          );
        })}
      </div>

      <div className="form-grid wallet-form">
        <label>
          Opponent address
          <input
            value={form.opponent}
            onChange={(event) => onUpdateForm("opponent", event.target.value)}
            placeholder="0x..."
          />
        </label>
        <label>
          Your deposit
          <input
            value={form.initiatorAmount}
            onChange={(event) =>
              onUpdateForm("initiatorAmount", event.target.value)
            }
            placeholder="0.00"
            inputMode="decimal"
          />
        </label>
        <label>
          Opponent deposit
          <input
            value={form.opponentAmount}
            onChange={(event) =>
              onUpdateForm("opponentAmount", event.target.value)
            }
            placeholder="0.00"
            inputMode="decimal"
          />
        </label>
        {form.tokenId === "CUSTOM" && (
          <label>
            ERC-20 contract
            <input
              value={form.customAddress}
              onChange={(event) =>
                onUpdateForm("customAddress", event.target.value)
              }
              placeholder="0x..."
            />
          </label>
        )}
      </div>

      <label className="permission-toggle">
        <input
          type="checkbox"
          checked={form.oponentCanControl}
          onChange={(event) =>
            onUpdateForm("oponentCanControl", event.target.checked)
          }
        />
        <span>
          <strong>Give opponent withdraw control</strong>
          <small>Withdraw will require both approvals.</small>
        </span>
      </label>

      <div className="create-footer">
        <div className="approval-note">
          <strong>{isErc20Create ? "ERC-20 approval" : "Native coin"}</strong>
          <span>
            {isErc20Create
              ? "First approve the TrustLock contract for the exact token amount, then create the lock."
              : "ETH locks are created in one transaction with your deposit attached as msg.value."}
          </span>
          {selectedToken.kind !== "native" && selectedTokenAddress && (
            <small>{shortenAddress(selectedTokenAddress)}</small>
          )}
        </div>
        <button
          type="button"
          className="primary-button create-action"
          disabled={busy || !account || !canCreate}
          onClick={onSubmit}
        >
          {busy ? (
            <RefreshCw size={18} className="spin" />
          ) : createNeedsApproval ? (
            <ShieldCheck size={18} />
          ) : (
            <Lock size={18} />
          )}
          {!canCreate
            ? "Unlock creator access first"
            : createNeedsApproval
              ? "Approve TrustLock"
              : selectedToken.kind === "native"
                ? "Create ETH lock"
                : "Create ERC-20 lock"}
        </button>
      </div>
    </section>
  );
}
