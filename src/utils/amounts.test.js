import { describe, expect, it } from "vitest";
import { formatAmount, parseAmount, shortenAddress } from "./amounts";

describe("amount helpers", () => {
  it("parses decimal input with token decimals", () => {
    expect(parseAmount("1.25", 6)).to.equal(1250000n);
    expect(parseAmount("1,25", 6)).to.equal(1250000n);
  });

  it("rejects empty, invalid, and zero amounts", () => {
    expect(() => parseAmount("", 18)).to.throw("Amount is required");
    expect(() => parseAmount("abc", 18)).to.throw("positive number");
    expect(() => parseAmount("0", 18)).to.throw("greater than zero");
  });

  it("formats bigint amounts compactly", () => {
    expect(formatAmount(1250000n, 6, "USDC")).to.equal("1.25 USDC");
    expect(formatAmount(1000000000000000000n, 18, "ETH")).to.equal("1 ETH");
  });

  it("shortens EVM addresses", () => {
    expect(shortenAddress("0x1111111111111111111111111111111111111111")).to.equal(
      "0x1111...1111",
    );
  });
});
