import { afterEach, describe, expect, it, vi } from "vitest";
import { discoverInjectedWallets, getInjectedWalletKey } from "./wallet";

function setEthereum(provider) {
  Object.defineProperty(window, "ethereum", {
    configurable: true,
    value: provider,
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(window, "ethereum");
});

describe("wallet discovery", () => {
  it("dedupes EIP-6963 MetaMask and legacy window.ethereum", () => {
    const eip6963Provider = { isMetaMask: true };
    const legacyProvider = { isMetaMask: true };
    const snapshots = [];

    setEthereum(legacyProvider);

    function announceMetaMask(event) {
      if (event.type !== "eip6963:requestProvider") {
        return;
      }

      window.dispatchEvent(
        new CustomEvent("eip6963:announceProvider", {
          detail: {
            info: {
              uuid: "metamask-eip6963",
              name: "MetaMask",
              rdns: "io.metamask",
              icon: "",
            },
            provider: eip6963Provider,
          },
        }),
      );
    }

    window.addEventListener("eip6963:requestProvider", announceMetaMask);
    const cleanup = discoverInjectedWallets((wallets) => snapshots.push(wallets));
    window.removeEventListener("eip6963:requestProvider", announceMetaMask);
    cleanup();

    const latest = snapshots.at(-1) || [];
    expect(latest).to.have.length(1);
    expect(getInjectedWalletKey(latest[0])).to.equal("io.metamask");
  });

  it("keeps different injected wallets visible", () => {
    const wallets = [];
    const cleanup = discoverInjectedWallets((next) => wallets.push(next));

    window.dispatchEvent(
      new CustomEvent("eip6963:announceProvider", {
        detail: {
          info: {
            uuid: "wallet-a",
            name: "Wallet A",
            rdns: "com.wallet.a",
            icon: "",
          },
          provider: {},
        },
      }),
    );
    window.dispatchEvent(
      new CustomEvent("eip6963:announceProvider", {
        detail: {
          info: {
            uuid: "wallet-b",
            name: "Wallet B",
            rdns: "com.wallet.b",
            icon: "",
          },
          provider: {},
        },
      }),
    );
    cleanup();

    expect(wallets.at(-1)).to.have.length(2);
  });
});
