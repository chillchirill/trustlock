import {
  ArrowDownToLine,
  CheckCircle2,
  ChevronRight,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { ZeroAddress } from "ethers";
import { findKnownTokenByAddress } from "../config/tokens";
import { formatAmount, shortenAddress } from "../utils/amounts";
import {
  getAvailableActions,
  getControlLabel,
  getDepositRole,
  getDepositStatus,
  getWithdrawVoteLabel,
  hasEnoughAllowance,
} from "../features/locks/depositModel";
import StatusBadge from "./StatusBadge";
import TokenIcon from "./TokenIcon";
import { roleLabel } from "./statusLabels";

export default function DepositCard({
  account,
  allowance,
  busy,
  deposit,
  onApprove,
  onAgreeWithdraw,
  onDeposit,
  onWithdraw,
}) {
  const role = getDepositRole(deposit, account);
  const status = getDepositStatus(deposit, account);
  const actions = getAvailableActions(deposit, account);
  const known = findKnownTokenByAddress(deposit.coin);
  const isNative = deposit.coin.toLowerCase() === ZeroAddress.toLowerCase();
  const token = known || {
    symbol: "ERC-20",
    name: "Custom token",
    decimals: 18,
    kind: "erc20",
    logoURI: "",
  };
  const decimals = token.decimals ?? 18;
  const erc20DepositNeedsApproval =
    actions.includes("depositErc20") &&
    !hasEnoughAllowance(allowance, deposit.plannedAmountOponent);

  return (
    <article className={`activity-card status-border-${status}`}>
      <div className="activity-main">
        <div className="asset-line">
          <TokenIcon token={token} />
          <div className="asset-copy">
            <strong>{token.symbol}</strong>
            <span>{isNative ? "Native coin" : shortenAddress(deposit.coin)}</span>
          </div>
        </div>

        <div className="activity-meta">
          <StatusBadge status={status} />
          <span>{roleLabel(role)}</span>
        </div>

        <div className="amount-stack">
          <strong>
            {formatAmount(deposit.amountInitiator, decimals, token.symbol)}
          </strong>
          <span>
            opponent{" "}
            {formatAmount(
              deposit.plannedAmountOponent,
              decimals,
              token.symbol,
            )}
          </span>
        </div>

        <div className="row-action">
          {actions.includes("withdraw") && (
            <button
              type="button"
              className="primary-button compact"
              disabled={busy}
              onClick={onWithdraw}
            >
              <CheckCircle2 size={17} />
              Withdraw
            </button>
          )}
          {actions.includes("agreeWithdraw") && (
            <button
              type="button"
              className="primary-button compact"
              disabled={busy}
              onClick={() => onAgreeWithdraw(true)}
            >
              <CheckCircle2 size={17} />
              Approve withdraw
            </button>
          )}
          {actions.includes("cancelWithdrawAgreement") && (
            <button
              type="button"
              className="secondary-button compact"
              disabled={busy}
              onClick={() => onAgreeWithdraw(false)}
            >
              <XCircle size={17} />
              Cancel approval
            </button>
          )}
          {actions.includes("depositEth") && (
            <button
              type="button"
              className="primary-button compact"
              disabled={busy}
              onClick={onDeposit}
            >
              <ArrowDownToLine size={17} />
              Deposit
            </button>
          )}
          {actions.includes("depositErc20") && (
            <button
              type="button"
              className="primary-button compact"
              disabled={busy}
              onClick={erc20DepositNeedsApproval ? onApprove : onDeposit}
            >
              <ShieldCheck size={17} />
              {erc20DepositNeedsApproval ? "Approve" : "Deposit"}
            </button>
          )}
          {!actions.length && <ChevronRight size={20} className="quiet-icon" />}
        </div>
      </div>

      <div className="activity-details">
        <div>
          <span>Index</span>
          <strong>#{deposit.index}</strong>
        </div>
        <div>
          <span>Initiator</span>
          <strong>{shortenAddress(deposit.initiator)}</strong>
        </div>
        <div>
          <span>Opponent</span>
          <strong>{shortenAddress(deposit.oponent)}</strong>
        </div>
        <div>
          <span>State</span>
          <strong>{deposit.oponentDeposit ? "Both deposits in" : "Waiting"}</strong>
        </div>
        <div>
          <span>Control</span>
          <strong>{getControlLabel(deposit)}</strong>
        </div>
        <div>
          <span>Withdraw vote</span>
          <strong className="control-pills">
            <span
              className={
                deposit.initiatorAgreeWithdraw
                  ? "vote-pill vote-pill-yes"
                  : "vote-pill"
              }
            >
              I: {getWithdrawVoteLabel(deposit.initiatorAgreeWithdraw)}
            </span>
            <span
              className={
                deposit.oponentAgreeWithdraw
                  ? "vote-pill vote-pill-yes"
                  : "vote-pill"
              }
            >
              O: {getWithdrawVoteLabel(deposit.oponentAgreeWithdraw)}
            </span>
          </strong>
        </div>
      </div>
    </article>
  );
}
