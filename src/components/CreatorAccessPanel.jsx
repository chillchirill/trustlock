import { CreditCard, RefreshCw, ShieldCheck } from "lucide-react";
import { ACCESS_PAYMENT_TOKENS } from "../features/access/useCreatorAccess";
import { formatAmount } from "../utils/amounts";
import TokenIcon from "./TokenIcon";

export default function CreatorAccessPanel({
  busy,
  loading,
  paymentNeedsApproval,
  prices,
  selectedPaymentToken,
  selectedPrice,
  selectedPaymentTokenId,
  onApprove,
  onPay,
  onSelectToken,
}) {
  return (
    <section className="creator-access-panel" aria-labelledby="creator-access">
      <div className="section-title">
        <div>
          <span className="micro-label">Creator access</span>
          <h2 id="creator-access">Unlock lock creation</h2>
        </div>
        <div className="selected-asset">
          <TokenIcon token={selectedPaymentToken} size="lg" />
          <div>
            <strong>
              {formatAmount(
                selectedPrice,
                selectedPaymentToken.decimals,
                selectedPaymentToken.symbol,
              )}
            </strong>
            <span>Current fee</span>
          </div>
        </div>
      </div>

      <div className="access-payment-row">
        <div className="token-rail access-token-rail" role="list">
          {ACCESS_PAYMENT_TOKENS.map((token) => (
            <button
              type="button"
              className={
                selectedPaymentTokenId === token.id
                  ? "token-tile active"
                  : "token-tile"
              }
              key={token.id}
              onClick={() => onSelectToken(token.id)}
              role="listitem"
            >
              <TokenIcon token={token} />
              <span>
                <strong>{token.symbol}</strong>
                <small>
                  {formatAmount(prices[token.id], token.decimals, token.symbol)}
                </small>
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="primary-button access-action"
          disabled={busy || loading || selectedPrice <= 0n}
          onClick={paymentNeedsApproval ? onApprove : onPay}
        >
          {busy || loading ? (
            <RefreshCw size={18} className="spin" />
          ) : paymentNeedsApproval ? (
            <ShieldCheck size={18} />
          ) : (
            <CreditCard size={18} />
          )}
          {selectedPrice <= 0n
            ? "Access fee is not configured"
            : paymentNeedsApproval
              ? "Approve access fee"
              : "Pay access fee"}
        </button>
      </div>
    </section>
  );
}
