import { describe, expect, it } from "vitest";
import {
  MISSING_CONTRACT_CODE_MESSAGE,
  assertContractCode,
  assertSufficientAllowance,
  hasContractCode,
} from "./contracts";

describe("contract helpers", () => {
  it("detects missing and valid contract bytecode", () => {
    expect(hasContractCode("0x")).to.equal(false);
    expect(hasContractCode("0x60006000")).to.equal(true);
  });

  it("blocks TrustLock actions when bytecode is missing", async () => {
    const provider = {
      getCode: async () => "0x",
    };

    await expect(
      assertContractCode(
        provider,
        "0x1111111111111111111111111111111111111111",
        "TrustLock",
      ),
    ).rejects.toThrow(MISSING_CONTRACT_CODE_MESSAGE);
  });

  it("allows actions when bytecode exists", async () => {
    const provider = {
      getCode: async () => "0x60006000",
    };

    await expect(
      assertContractCode(
        provider,
        "0x1111111111111111111111111111111111111111",
        "TrustLock",
      ),
    ).resolves.to.equal("0x60006000");
  });

  it("blocks insufficient ERC-20 allowance", () => {
    expect(() =>
      assertSufficientAllowance({ allowance: 99n, amount: 100n }),
    ).to.throw("Insufficient allowance");
  });

  it("accepts sufficient ERC-20 allowance", () => {
    expect(assertSufficientAllowance({ allowance: 100n, amount: 100n })).to.equal(
      true,
    );
  });
});
