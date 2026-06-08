import { describe, expect, it } from "vitest";
import { BASE_TOKENS, NATIVE_TOKEN_ADDRESS, getTokenAddress } from "./tokens";

describe("Base token config", () => {
  it("contains only Base token addresses and no Hardhat network map", () => {
    const bySymbol = Object.fromEntries(
      BASE_TOKENS.map((token) => [token.symbol, token]),
    );

    expect(bySymbol.ETH.address).to.equal(NATIVE_TOKEN_ADDRESS);
    expect(bySymbol.USDT.address).to.equal(
      "0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2",
    );
    expect(bySymbol.USDC.address).to.equal(
      "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    );
    expect(bySymbol.EURC.address).to.equal(
      "0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42",
    );
    expect(bySymbol.USDC.addresses).to.equal(undefined);
  });

  it("resolves native, known ERC-20, and custom token addresses", () => {
    expect(getTokenAddress(BASE_TOKENS[0])).to.equal(NATIVE_TOKEN_ADDRESS);
    expect(getTokenAddress(BASE_TOKENS[2])).to.equal(
      "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    );
    expect(getTokenAddress(BASE_TOKENS[4], "0xabc")).to.equal("0xabc");
  });
});
