import { describe, expect, it, vi } from "vitest";
import { ensureBaseNetwork, normalizeChainId } from "./baseNetwork";

describe("Base network helper", () => {
  it("normalizes numeric and hex chain IDs", () => {
    expect(normalizeChainId("0x2105")).to.equal(8453);
    expect(normalizeChainId(8453)).to.equal(8453);
  });

  it("does nothing when the wallet is already on Base", async () => {
    const request = vi.fn(async ({ method }) => {
      if (method === "eth_chainId") {
        return "0x2105";
      }
      throw new Error("unexpected request");
    });

    await expect(ensureBaseNetwork({ request })).resolves.to.equal(8453);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("switches to Base when the wallet knows the chain", async () => {
    const request = vi.fn(async ({ method }) => {
      if (method === "eth_chainId") {
        return "0x1";
      }
      if (method === "wallet_switchEthereumChain") {
        return null;
      }
      throw new Error("unexpected request");
    });

    await expect(ensureBaseNetwork({ request })).resolves.to.equal(8453);
    expect(request).toHaveBeenCalledWith({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: "0x2105" }],
    });
  });

  it("adds Base when the wallet does not know it yet", async () => {
    const request = vi.fn(async ({ method }) => {
      if (method === "eth_chainId") {
        return "0x1";
      }
      if (method === "wallet_switchEthereumChain") {
        const error = new Error("unknown chain");
        error.code = 4902;
        throw error;
      }
      if (method === "wallet_addEthereumChain") {
        return null;
      }
      throw new Error("unexpected request");
    });

    await expect(ensureBaseNetwork({ request })).resolves.to.equal(8453);
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "wallet_addEthereumChain",
      }),
    );
  });
});
