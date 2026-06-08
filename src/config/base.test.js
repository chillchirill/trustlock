import { describe, expect, it } from "vitest";
import {
  BASE_CHAIN,
  BASE_CHAIN_ID,
  BASE_CHAIN_ID_HEX,
  DOUBLE_DEPOSIT_ADDRESS,
  isBaseChain,
} from "./base";

describe("Base network config", () => {
  it("uses Base Mainnet only", () => {
    expect(BASE_CHAIN_ID).to.equal(8453);
    expect(BASE_CHAIN_ID_HEX).to.equal("0x2105");
    expect(BASE_CHAIN.rpcUrls[0]).to.equal("https://mainnet.base.org");
    expect(isBaseChain(8453)).to.equal(true);
    expect(isBaseChain(31337)).to.equal(false);
  });

  it("uses the official TrustLock contract address", () => {
    expect(DOUBLE_DEPOSIT_ADDRESS).to.equal(
      "0x919C3Ae408cdEDeBe955CF29D9eD6E7ef6Cb63B8",
    );
  });
});
