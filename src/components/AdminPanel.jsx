import { useState } from "react";
import { Save } from "lucide-react";
import { ACCESS_PAYMENT_TOKENS } from "../features/access/useCreatorAccess";
import { formatAmount } from "../utils/amounts";
import TokenIcon from "./TokenIcon";

export default function AdminPanel({ busy, owner, prices, onUpdatePrice }) {
  const [drafts, setDrafts] = useState({});

  function updateDraft(tokenId, value) {
    setDrafts((current) => ({ ...current, [tokenId]: value }));
  }

  return (
    <section className="admin-panel" aria-labelledby="admin-title">
      <div className="section-title">
        <div>
          <span className="micro-label">Admin</span>
          <h1 id="admin-title">Access fees</h1>
        </div>
        <div className="base-status admin-owner">
          <span>Owner</span>
          <strong>{owner}</strong>
        </div>
      </div>

      <div className="admin-price-grid">
        {ACCESS_PAYMENT_TOKENS.map((token) => (
          <div className="admin-price-row" key={token.id}>
            <div className="asset-line">
              <TokenIcon token={token} />
              <div className="asset-copy">
                <strong>{token.symbol}</strong>
                <span>
                  Current {formatAmount(prices[token.id], token.decimals, token.symbol)}
                </span>
              </div>
            </div>

            <input
              value={drafts[token.id] || ""}
              onChange={(event) => updateDraft(token.id, event.target.value)}
              placeholder="0.00"
              inputMode="decimal"
              aria-label={`${token.symbol} access fee`}
            />

            <button
              type="button"
              className="primary-button compact"
              disabled={busy || drafts[token.id] === undefined || drafts[token.id] === ""}
              onClick={() => onUpdatePrice(token.id, drafts[token.id])}
            >
              <Save size={16} />
              Save
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
