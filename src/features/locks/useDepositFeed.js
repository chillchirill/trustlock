import { useCallback, useState } from "react";
import { ZeroAddress } from "ethers";
import { DOUBLE_DEPOSIT_ADDRESS, TRUSTLOCK_START_BLOCK } from "../../config/base";
import {
  assertContractCode,
  getReadOnlyDoubleDeposit,
} from "../../blockchain/contracts";
import {
  isDeletedDeposit,
  mergeDepositEvents,
  normalizeSecDep,
} from "./depositModel";

export function useDepositFeed({ account, provider }) {
  const [deposits, setDeposits] = useState([]);
  const [feedLoading, setFeedLoading] = useState(false);

  const clearDeposits = useCallback(() => setDeposits([]), []);

  const loadDeposits = useCallback(async () => {
    if (!provider || !account) {
      setDeposits([]);
      return [];
    }

    setFeedLoading(true);
    try {
      await assertContractCode(provider, DOUBLE_DEPOSIT_ADDRESS, "TrustLock");
      const contract = getReadOnlyDoubleDeposit(provider);
      const filters = [
        contract.filters.create(account, null),
        contract.filters.create(null, account),
        contract.filters.oponent(account, null),
        contract.filters.oponent(null, account),
        contract.filters.withdraw(account, null),
        contract.filters.withdraw(null, account),
      ];

      const results = await Promise.all(
        filters.map((filter) =>
          contract.queryFilter(filter, TRUSTLOCK_START_BLOCK, "latest"),
        ),
      );
      const byLog = new Map();
      results
        .flat()
        .forEach((log) =>
          byLog.set(`${log.transactionHash}:${log.index ?? log.logIndex}`, log),
        );

      const merged = mergeDepositEvents(Array.from(byLog.values()));
      const nextDeposits = [];

      for (const entry of merged) {
        try {
          const secdep = await contract.getSecDep(entry.index);
          if (
            !isDeletedDeposit(secdep) &&
            secdep.initiator?.toLowerCase() !== ZeroAddress.toLowerCase()
          ) {
            nextDeposits.push(
              normalizeSecDep(secdep, entry.index, {
                latestLog: entry.latestLog,
              }),
            );
          }
        } catch {
          // A stale event index should not break the whole feed.
        }
      }

      setDeposits(nextDeposits);
      return nextDeposits;
    } finally {
      setFeedLoading(false);
    }
  }, [account, provider]);

  return {
    deposits,
    feedLoading,
    clearDeposits,
    loadDeposits,
  };
}
