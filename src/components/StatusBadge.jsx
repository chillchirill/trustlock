import { statusLabel } from "./statusLabels";

export default function StatusBadge({ status }) {
  return (
    <span className={`status-badge status-${status}`}>
      {statusLabel(status)}
    </span>
  );
}
