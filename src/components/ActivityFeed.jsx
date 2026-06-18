import { Lock, RefreshCw } from "lucide-react";
import DepositCard from "./DepositCard";

export default function ActivityFeed({
  account,
  allowances,
  busy,
  deposits,
  feedLoading,
  onAgreeWithdraw,
  onApprove,
  onDeposit,
  onRefresh,
  onWithdraw,
}) {
  return (
    <section className="activity-panel" aria-labelledby="activity-title">
      <div className="section-title activity-title">
        <div>
          <span className="micro-label">Activity</span>
          <h2 id="activity-title">TrustLock feed</h2>
        </div>
        <button
          type="button"
          className="secondary-button"
          onClick={onRefresh}
          disabled={feedLoading || !account}
        >
          <RefreshCw size={17} className={feedLoading ? "spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="feed-list">
        {!account && <EmptyFeed text="Connect a wallet to see deposits." />}
        {account && deposits.length === 0 && !feedLoading && (
          <EmptyFeed text="This address has no active TrustLock deposits yet." />
        )}
        {deposits.map((deposit) => (
          <DepositCard
            key={deposit.index}
            account={account}
            allowance={allowances[deposit.index] || 0n}
            busy={busy}
            deposit={deposit}
            onApprove={() => onApprove(deposit)}
            onAgreeWithdraw={(action) => onAgreeWithdraw(deposit, action)}
            onDeposit={() => onDeposit(deposit)}
            onWithdraw={() => onWithdraw(deposit)}
          />
        ))}
      </div>
    </section>
  );
}

function EmptyFeed({ text }) {
  return (
    <div className="empty-feed">
      <Lock size={22} />
      <span>{text}</span>
    </div>
  );
}
