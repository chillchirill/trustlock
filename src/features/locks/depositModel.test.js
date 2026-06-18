import { describe, expect, it } from "vitest";
import {
  getAvailableActions,
  getControlLabel,
  getCreateSubmitMode,
  getDepositRole,
  getDepositStatus,
  getWithdrawVoteLabel,
  hasEnoughAllowance,
  isDeletedDeposit,
  mergeDepositEvents,
  normalizeSecDep,
  shouldWarnForOpponentCode,
} from "./depositModel";

const initiator = "0x1111111111111111111111111111111111111111";
const oponent = "0x2222222222222222222222222222222222222222";
const erc20 = "0x3333333333333333333333333333333333333333";
const zero = "0x0000000000000000000000000000000000000000";

function log(name, index, blockNumber, logIndex = 0) {
  return {
    blockNumber,
    index: logIndex,
    logIndex,
    transactionHash: `${name}-${index}-${blockNumber}-${logIndex}`,
    fragment: { name },
    args: { index: BigInt(index) },
  };
}

describe("deposit model", () => {
  it("merges events by index, dedupes repeats, filters withdrawn, and sorts newest first", () => {
    const merged = mergeDepositEvents([
      log("create", 1, 10, 0),
      log("oponent", 1, 11, 0),
      log("create", 2, 12, 0),
      log("withdraw", 2, 13, 0),
      log("create", 1, 10, 0),
    ]);

    expect(merged).to.have.length(1);
    expect(merged[0].index).to.equal("1");
    expect(Array.from(merged[0].events)).to.include.members([
      "create",
      "oponent",
    ]);
  });

  it("normalizes secdep values and derives role, status, and actions", () => {
    const deposit = normalizeSecDep(
      {
        initiator,
        oponent,
        AmountInitiator: 100n,
        planedAmountOponent: 50n,
        oponentDeposit: false,
        coin: erc20,
        oponentCanControl: true,
        initiatorAgreeWithdraw: true,
        oponentAgreeWithdraw: false,
      },
      7,
    );

    expect(deposit.oponentCanControl).to.equal(true);
    expect(deposit.initiatorAgreeWithdraw).to.equal(true);
    expect(deposit.oponentAgreeWithdraw).to.equal(false);
    expect(getControlLabel(deposit)).to.equal("Both");
    expect(getWithdrawVoteLabel(deposit.initiatorAgreeWithdraw)).to.equal("yes");
    expect(getDepositRole(deposit, oponent)).to.equal("oponent");
    expect(getDepositStatus(deposit, oponent)).to.equal("yourDepositNeeded");
    expect(getAvailableActions(deposit, oponent)).to.deep.equal(["depositErc20"]);
    expect(hasEnoughAllowance(49n, 50n)).to.equal(false);
    expect(hasEnoughAllowance(50n, 50n)).to.equal(true);
  });

  it("defaults new withdraw-control fields to false for old tuple shapes", () => {
    const deposit = normalizeSecDep(
      {
        initiator,
        oponent,
        AmountInitiator: 100n,
        planedAmountOponent: 50n,
        oponentDeposit: true,
        coin: zero,
      },
      8,
    );

    expect(deposit.oponentCanControl).to.equal(false);
    expect(deposit.initiatorAgreeWithdraw).to.equal(false);
    expect(deposit.oponentAgreeWithdraw).to.equal(false);
    expect(getAvailableActions(deposit, initiator)).to.deep.equal(["withdraw"]);
    expect(getAvailableActions(deposit, oponent)).to.deep.equal([]);
  });

  it("derives withdraw approval statuses and actions for both participants", () => {
    const deposit = normalizeSecDep(
      {
        initiator,
        oponent,
        AmountInitiator: 100n,
        planedAmountOponent: 50n,
        oponentDeposit: true,
        coin: zero,
        oponentCanControl: true,
        initiatorAgreeWithdraw: false,
        oponentAgreeWithdraw: true,
      },
      9,
    );

    expect(getDepositStatus(deposit, initiator)).to.equal("yourApprovalNeeded");
    expect(getAvailableActions(deposit, initiator)).to.deep.equal([
      "agreeWithdraw",
    ]);
    expect(getDepositStatus(deposit, oponent)).to.equal("waitingForApproval");
    expect(getAvailableActions(deposit, oponent)).to.deep.equal([
      "cancelWithdrawAgreement",
    ]);

    const ready = {
      ...deposit,
      initiatorAgreeWithdraw: true,
      oponentAgreeWithdraw: true,
    };
    expect(getDepositStatus(ready, initiator)).to.equal("readyToWithdraw");
    expect(getAvailableActions(ready, initiator)).to.deep.equal(["withdraw"]);
  });

  it("detects deleted cells, opponent contract risk, and create submit mode", () => {
    expect(isDeletedDeposit({ initiator: zero })).to.equal(true);
    expect(isDeletedDeposit({ initiator })).to.equal(false);
    expect(shouldWarnForOpponentCode("0x")).to.equal(false);
    expect(shouldWarnForOpponentCode("0x60006000")).to.equal(true);
    expect(
      getCreateSubmitMode({ isErc20: true, amount: 100n, allowance: 99n }),
    ).to.equal("approve");
    expect(
      getCreateSubmitMode({ isErc20: true, amount: 100n, allowance: 100n }),
    ).to.equal("create");
    expect(
      getCreateSubmitMode({ isErc20: false, amount: 100n, allowance: 0n }),
    ).to.equal("create");
  });
});
