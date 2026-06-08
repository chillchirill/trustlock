export const STATUS_LABELS = {
  waitingForOpponent: "Waiting for opponent",
  yourDepositNeeded: "Your deposit needed",
  readyToWithdraw: "Ready to withdraw",
  lockedUntilWithdraw: "Funds deposited",
};

export const ROLE_LABELS = {
  initiator: "You are initiator",
  oponent: "You are opponent",
  viewer: "Viewer",
};

export function statusLabel(status) {
  return STATUS_LABELS[status] || "Unknown status";
}

export function roleLabel(role) {
  return ROLE_LABELS[role] || "Viewer";
}
