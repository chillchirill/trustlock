import { describe, expect, it } from "vitest";
import { roleLabel, statusLabel } from "./statusLabels";

describe("status labels", () => {
  it("returns English status labels", () => {
    expect(statusLabel("waitingForOpponent")).to.equal("Waiting for opponent");
    expect(statusLabel("yourDepositNeeded")).to.equal("Your deposit needed");
    expect(statusLabel("readyToWithdraw")).to.equal("Ready to withdraw");
    expect(statusLabel("lockedUntilWithdraw")).to.equal("Funds deposited");
    expect(statusLabel("yourApprovalNeeded")).to.equal("Your approval needed");
    expect(statusLabel("waitingForApproval")).to.equal("Waiting for approval");
  });

  it("returns English role labels", () => {
    expect(roleLabel("initiator")).to.equal("You are initiator");
    expect(roleLabel("oponent")).to.equal("You are opponent");
    expect(roleLabel("viewer")).to.equal("Viewer");
  });
});
