import { AlertTriangle } from "lucide-react";

const CONTRACT_WARNING =
  "The opponent address is a smart contract. If that contract rejects ETH transfers, withdraw can revert and funds may remain locked. Continue only if you understand this risk.";

export default function RiskModal({
  open,
  confirmed,
  onCancel,
  onConfirm,
  onToggleConfirmed,
}) {
  if (!open) {
    return null;
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal">
        <AlertTriangle size={32} />
        <h2>Careful: the opponent is a smart contract</h2>
        <p>{CONTRACT_WARNING}</p>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => onToggleConfirmed(event.target.checked)}
          />
          I understand the risk of funds staying locked.
        </label>
        <div className="modal-actions">
          <button type="button" className="ghost-button" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="primary-button"
            disabled={!confirmed}
            onClick={onConfirm}
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
