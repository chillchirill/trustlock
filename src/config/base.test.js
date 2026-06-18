import { describe, expect, it } from "vitest";
import { isAddress } from "ethers";
import {
  BASE_CHAIN,
  BASE_CHAIN_ID,
  BASE_CHAIN_ID_HEX,
  BASE_CHAIN_NAME,
  CREATOR_ACCESS_ADDRESS,
  DOUBLE_DEPOSIT_ADDRESS,
  isBaseChain,
} from "./base";

describe("Base network config", () => {
  it("uses Base Mainnet only", () => {
    expect(BASE_CHAIN_ID).to.equal(8453);
    expect(BASE_CHAIN_ID_HEX).to.equal("0x2105");
    expect(BASE_CHAIN_NAME).to.equal("Base Mainnet");
    expect(BASE_CHAIN.name).to.equal("Base Mainnet");
    expect(BASE_CHAIN.rpcUrls[0]).to.equal("https://mainnet.base.org");
    expect(isBaseChain(8453)).to.equal(true);
    expect(isBaseChain(31337)).to.equal(false);
  });

  it("has a valid TrustLock contract address value", () => {
    expect(isAddress(DOUBLE_DEPOSIT_ADDRESS)).to.equal(true);
  });

  it("has a valid CreatorAccess address value", () => {
    expect(isAddress(CREATOR_ACCESS_ADDRESS)).to.equal(true);
  });
});
