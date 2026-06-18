import { ZeroAddress } from "ethers";

export function logPosition(log) {
  return `${log.blockNumber || 0}:${log.index ?? log.logIndex ?? 0}`;
}

export function mergeDepositEvents(logs) {
  const byIndex = new Map();

  for (const log of logs) {
    const parsedIndex = log.args?.index ?? log.args?.[2];
    if (parsedIndex === undefined || parsedIndex === null) {
      continue;
    }

    const index = parsedIndex.toString();
    const type = log.fragment?.name || log.eventName || log.event || log.name;
    const previous = byIndex.get(index);
    const currentOrder =
      BigInt(log.blockNumber || 0) * 1000000n +
      BigInt(log.index ?? log.logIndex ?? 0);
    const previousOrder = previous?.order ?? -1n;

    const next = previous || {
      index,
      events: new Set(),
      logs: [],
      latestLog: log,
      withdrawn: false,
      order: currentOrder,
    };

    next.events.add(type);
    next.logs.push(log);
    next.withdrawn = next.withdrawn || type === "withdraw";

    if (currentOrder >= previousOrder) {
      next.latestLog = log;
      next.order = currentOrder;
    }

    byIndex.set(index, next);
  }

  return Array.from(byIndex.values())
    .filter((entry) => !entry.withdrawn)
    .sort((a, b) => {
      if (a.order === b.order) {
        return Number(BigInt(b.index) - BigInt(a.index));
      }

      return a.order > b.order ? -1 : 1;
    });
}

export function isDeletedDeposit(secdep) {
  return !secdep || secdep.initiator?.toLowerCase() === ZeroAddress.toLowerCase();
}

export function normalizeSecDep(secdep, index, meta = {}) {
  return {
    index: index.toString(),
    initiator: secdep.initiator,
    oponent: secdep.oponent,
    amountInitiator: BigInt(
      secdep.AmountInitiator ?? secdep.amountInitiator ?? secdep[2] ?? 0,
    ),
    plannedAmountOponent: BigInt(
      secdep.planedAmountOponent ??
        secdep.plannedAmountOponent ??
        secdep[3] ??
        0,
    ),
    oponentDeposit: Boolean(secdep.oponentDeposit ?? secdep[4]),
    coin: secdep.coin,
    oponentCanControl: Boolean(secdep.oponentCanControl ?? secdep[6]),
    initiatorAgreeWithdraw: Boolean(
      secdep.initiatorAgreeWithdraw ?? secdep[7],
    ),
    oponentAgreeWithdraw: Boolean(secdep.oponentAgreeWithdraw ?? secdep[8]),
    ...meta,
  };
}

export function getDepositRole(deposit, account) {
  const user = account?.toLowerCase();
  if (!user) {
    return "viewer";
  }

  if (deposit.initiator?.toLowerCase() === user) {
    return "initiator";
  }

  if (deposit.oponent?.toLowerCase() === user) {
    return "oponent";
  }

  return "viewer";
}

export function getDepositStatus(deposit, account) {
  const role = getDepositRole(deposit, account);

  if (!deposit.oponentDeposit && role === "oponent") {
    return "yourDepositNeeded";
  }

  if (!deposit.oponentDeposit) {
    return "waitingForOpponent";
  }

  if (!deposit.oponentCanControl) {
    return role === "initiator" ? "readyToWithdraw" : "lockedUntilWithdraw";
  }

  if (deposit.initiatorAgreeWithdraw && deposit.oponentAgreeWithdraw) {
    return "readyToWithdraw";
  }

  if (
    (role === "initiator" && !deposit.initiatorAgreeWithdraw) ||
    (role === "oponent" && !deposit.oponentAgreeWithdraw)
  ) {
    return "yourApprovalNeeded";
  }

  return "waitingForApproval";
}

export function getAvailableActions(deposit, account) {
  const role = getDepositRole(deposit, account);

  if (role === "oponent" && !deposit.oponentDeposit) {
    return [
      deposit.coin?.toLowerCase() === ZeroAddress.toLowerCase()
        ? "depositEth"
        : "depositErc20",
    ];
  }

  if (!deposit.oponentDeposit) {
    return [];
  }

  if (!deposit.oponentCanControl) {
    return role === "initiator" ? ["withdraw"] : [];
  }

  if (role !== "initiator" && role !== "oponent") {
    return [];
  }

  if (deposit.initiatorAgreeWithdraw && deposit.oponentAgreeWithdraw) {
    return ["withdraw"];
  }

  const userAgreed =
    role === "initiator"
      ? deposit.initiatorAgreeWithdraw
      : deposit.oponentAgreeWithdraw;

  if (userAgreed) {
    return ["cancelWithdrawAgreement"];
  }

  return ["agreeWithdraw"];
}

export function getWithdrawVoteLabel(value) {
  return value ? "yes" : "no";
}

export function getControlLabel(deposit) {
  return deposit.oponentCanControl ? "Both" : "Initiator only";
}

export function getUserWithdrawAgreement(deposit, account) {
  const role = getDepositRole(deposit, account);

  if (role === "initiator") {
    return deposit.initiatorAgreeWithdraw;
  }

  if (role === "oponent") {
    return deposit.oponentAgreeWithdraw;
  }

  return false;
}

export function getOpponentDepositAction(deposit) {
  if (!deposit.oponentDeposit) {
    return [
      deposit.coin?.toLowerCase() === ZeroAddress.toLowerCase()
        ? "depositEth"
        : "depositErc20",
    ];
  }

  return [];
}

export function hasEnoughAllowance(allowance, amount) {
  return BigInt(allowance || 0) >= BigInt(amount || 0);
}

export function shouldWarnForOpponentCode(code) {
  return Boolean(code && code !== "0x");
}

export function getCreateSubmitMode({ isErc20, amount, allowance }) {
  if (!isErc20) {
    return "create";
  }

  return BigInt(allowance || 0) >= BigInt(amount || 0) &&
    BigInt(amount || 0) > 0n
    ? "create"
    : "approve";
}
