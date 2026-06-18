import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { network } from "hardhat";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const BASE_USDT = "0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2";
const BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const BASE_EURC = "0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42";

async function expectRevert(promise, reason) {
  await assert.rejects(promise, (error) => {
    assert.match(
      error?.message || String(error),
      new RegExp(reason.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    );
    return true;
  });
}

async function deployFixture({ payInitiator = true } = {}) {
  const connection = await network.create();
  const { ethers } = connection;
  const [owner, initiator, opponent, outsider] = await ethers.getSigners();
  const creatorAccess = await ethers.deployContract(
    "CreatorAccess",
    [BASE_USDT, BASE_USDC, BASE_EURC],
    owner,
  );
  await creatorAccess.waitForDeployment();

  const doubleDeposit = await ethers.deployContract(
    "DoubleDeposit",
    [await creatorAccess.getAddress()],
    owner,
  );
  await doubleDeposit.waitForDeployment();

  const accessPrice = ethers.parseEther("0.25");
  await (await creatorAccess.connect(owner).setEthPrice(accessPrice)).wait();

  if (payInitiator) {
    await (
      await creatorAccess.connect(initiator).payEth({ value: accessPrice })
    ).wait();
  }

  return {
    connection,
    ethers,
    owner,
    initiator,
    opponent,
    outsider,
    creatorAccess,
    doubleDeposit,
    accessPrice,
  };
}

async function closeFixture(fixture) {
  await fixture.connection.close();
}

async function createEthLock({
  doubleDeposit,
  initiator,
  opponent,
  ethers,
  oponentCanControl = false,
}) {
  const initiatorAmount = ethers.parseEther("1");
  const opponentAmount = ethers.parseEther("0.6");
  const tx = await doubleDeposit
    .connect(initiator)
    .createEth(await opponent.getAddress(), opponentAmount, oponentCanControl, {
      value: initiatorAmount,
    });
  await tx.wait();

  return { index: 0n, initiatorAmount, opponentAmount };
}

async function receiptGasCost(receipt) {
  return receipt.gasUsed * receipt.gasPrice;
}

describe("CreatorAccess ETH", () => {
  it("sets deployer as owner and blocks non-owner price updates", async () => {
    const fixture = await deployFixture({ payInitiator: false });
    try {
      assert.equal(await fixture.creatorAccess.owner(), await fixture.owner.getAddress());
      await expectRevert(
        fixture.creatorAccess
          .connect(fixture.initiator)
          .setEthPrice(fixture.ethers.parseEther("1")),
        "not owner",
      );
    } finally {
      await closeFixture(fixture);
    }
  });

  it("allows zero-price ETH access payments", async () => {
    const connection = await network.create();
    try {
      const { ethers } = connection;
      const [owner, initiator] = await ethers.getSigners();
      const ownerAddress = await owner.getAddress();
      const initiatorAddress = await initiator.getAddress();
      const creatorAccess = await ethers.deployContract(
        "CreatorAccess",
        [BASE_USDT, BASE_USDC, BASE_EURC],
        owner,
      );
      await creatorAccess.waitForDeployment();
      const ownerBefore = await ethers.provider.getBalance(ownerAddress);

      await (await creatorAccess.connect(initiator).payEth({ value: 0n })).wait();

      assert.equal(await creatorAccess.canCreate(initiatorAddress), true);
      assert.equal(await ethers.provider.getBalance(ownerAddress), ownerBefore);
      await expectRevert(
        creatorAccess.connect(initiator).payEth({ value: 0n }),
        "already allowed",
      );
    } finally {
      await connection.close();
    }
  });

  it("allows zero-price ERC-20 access payments without approval", async () => {
    const connection = await network.create();
    try {
      const { ethers } = connection;
      const [owner, initiator] = await ethers.getSigners();
      const initiatorAddress = await initiator.getAddress();
      const token = await ethers.deployContract(
        "TestToken",
        [initiatorAddress, ethers.parseEther("100")],
        owner,
      );
      await token.waitForDeployment();
      const tokenAddress = await token.getAddress();
      const creatorAccess = await ethers.deployContract(
        "CreatorAccess",
        [tokenAddress, BASE_USDC, BASE_EURC],
        owner,
      );
      await creatorAccess.waitForDeployment();

      await (await creatorAccess.connect(initiator).payErc20(tokenAddress)).wait();

      assert.equal(await creatorAccess.canCreate(initiatorAddress), true);
      assert.equal(await token.balanceOf(await owner.getAddress()), 0n);
      await expectRevert(
        creatorAccess.connect(initiator).payErc20(tokenAddress),
        "already allowed",
      );
    } finally {
      await connection.close();
    }
  });

  it("accepts exact payment, records access, and transfers fee to owner", async () => {
    const fixture = await deployFixture({ payInitiator: false });
    try {
      const ownerAddress = await fixture.owner.getAddress();
      const initiatorAddress = await fixture.initiator.getAddress();
      const ownerBefore = await fixture.ethers.provider.getBalance(ownerAddress);

      const tx = await fixture.creatorAccess
        .connect(fixture.initiator)
        .payEth({ value: fixture.accessPrice });
      await tx.wait();

      const ownerAfter = await fixture.ethers.provider.getBalance(ownerAddress);
      assert.equal(await fixture.creatorAccess.canCreate(initiatorAddress), true);
      assert.equal(ownerAfter - ownerBefore, fixture.accessPrice);
    } finally {
      await closeFixture(fixture);
    }
  });

  it("refunds ETH overpayment and rejects repeated payments", async () => {
    const fixture = await deployFixture({ payInitiator: false });
    try {
      const payerAddress = await fixture.initiator.getAddress();
      const payerBefore = await fixture.ethers.provider.getBalance(payerAddress);
      const value = fixture.accessPrice + fixture.ethers.parseEther("0.4");

      const tx = await fixture.creatorAccess
        .connect(fixture.initiator)
        .payEth({ value });
      const receipt = await tx.wait();
      const payerAfter = await fixture.ethers.provider.getBalance(payerAddress);

      assert.equal(
        payerBefore - payerAfter,
        fixture.accessPrice + (await receiptGasCost(receipt)),
      );
      await expectRevert(
        fixture.creatorAccess.connect(fixture.initiator).payEth({
          value: fixture.accessPrice,
        }),
        "already allowed",
      );
    } finally {
      await closeFixture(fixture);
    }
  });
});

describe("DoubleDeposit ETH create and classic withdraw", () => {
  it("requires creator access and validates ETH creation inputs", async () => {
    const fixture = await deployFixture({ payInitiator: false });
    try {
      const amount = fixture.ethers.parseEther("1");
      const planned = fixture.ethers.parseEther("0.5");
      await expectRevert(
        fixture.doubleDeposit
          .connect(fixture.initiator)
          .createEth(await fixture.opponent.getAddress(), planned, false, {
            value: amount,
          }),
        "creator not allowed",
      );

      await (
        await fixture.creatorAccess
          .connect(fixture.initiator)
          .payEth({ value: fixture.accessPrice })
      ).wait();

      await expectRevert(
        fixture.doubleDeposit
          .connect(fixture.initiator)
          .createEth(ZERO_ADDRESS, planned, false, { value: amount }),
        "oponent is zero",
      );
      await expectRevert(
        fixture.doubleDeposit
          .connect(fixture.initiator)
          .createEth(await fixture.initiator.getAddress(), planned, false, {
            value: amount,
          }),
        "oponent is initiator",
      );
      await expectRevert(
        fixture.doubleDeposit
          .connect(fixture.initiator)
          .createEth(await fixture.opponent.getAddress(), planned, false, {
            value: 0n,
          }),
        "no eth",
      );
      await expectRevert(
        fixture.doubleDeposit
          .connect(fixture.initiator)
          .createEth(await fixture.opponent.getAddress(), 0n, false, {
            value: amount,
          }),
        "oponent amount is zero",
      );
    } finally {
      await closeFixture(fixture);
    }
  });

  it("stores default withdraw-control bools for classic locks", async () => {
    const fixture = await deployFixture();
    try {
      await createEthLock(fixture);
      const item = await fixture.doubleDeposit.getSecDep(0n);

      assert.equal(item.oponentCanControl, false);
      assert.equal(item.initiatorAgreeWithdraw, false);
      assert.equal(item.oponentAgreeWithdraw, false);
    } finally {
      await closeFixture(fixture);
    }
  });

  it("blocks agreement calls and opponent withdraw for classic locks", async () => {
    const fixture = await deployFixture();
    try {
      await createEthLock(fixture);

      await expectRevert(
        fixture.doubleDeposit.connect(fixture.initiator).agreeWithdraw(0n, true),
        "oponent control disabled",
      );
      await expectRevert(
        fixture.doubleDeposit.connect(fixture.opponent).withdrawBoth(0n),
        "not initiator",
      );
    } finally {
      await closeFixture(fixture);
    }
  });

  it("lets initiator withdraw classic locks and deletes the cell", async () => {
    const fixture = await deployFixture();
    try {
      const { initiatorAmount } = await createEthLock(fixture);
      const contractAddress = await fixture.doubleDeposit.getAddress();
      const initiatorAddress = await fixture.initiator.getAddress();
      const initiatorBefore =
        await fixture.ethers.provider.getBalance(initiatorAddress);

      const tx = await fixture.doubleDeposit
        .connect(fixture.initiator)
        .withdrawBoth(0n);
      const receipt = await tx.wait();
      const initiatorAfter =
        await fixture.ethers.provider.getBalance(initiatorAddress);

      assert.equal(
        initiatorAfter - initiatorBefore,
        initiatorAmount - (await receiptGasCost(receipt)),
      );
      assert.equal(await fixture.ethers.provider.getBalance(contractAddress), 0n);
      const item = await fixture.doubleDeposit.getSecDep(0n);
      assert.equal(item.initiator, ZERO_ADDRESS);
    } finally {
      await closeFixture(fixture);
    }
  });
});

describe("DoubleDeposit controlled ETH withdraw", () => {
  it("requires both approvals before direct withdraw", async () => {
    const fixture = await deployFixture();
    try {
      await createEthLock({ ...fixture, oponentCanControl: true });

      await expectRevert(
        fixture.doubleDeposit.connect(fixture.initiator).withdrawBoth(0n),
        "withdraw not approved",
      );
      await expectRevert(
        fixture.doubleDeposit.connect(fixture.outsider).agreeWithdraw(0n, true),
        "not participant",
      );
    } finally {
      await closeFixture(fixture);
    }
  });

  it("allows each participant to set and cancel their own approval", async () => {
    const fixture = await deployFixture();
    try {
      await createEthLock({ ...fixture, oponentCanControl: true });

      await (
        await fixture.doubleDeposit
          .connect(fixture.initiator)
          .agreeWithdraw(0n, true)
      ).wait();
      let item = await fixture.doubleDeposit.getSecDep(0n);
      assert.equal(item.initiatorAgreeWithdraw, true);
      assert.equal(item.oponentAgreeWithdraw, false);

      await (
        await fixture.doubleDeposit
          .connect(fixture.initiator)
          .agreeWithdraw(0n, false)
      ).wait();
      item = await fixture.doubleDeposit.getSecDep(0n);
      assert.equal(item.initiatorAgreeWithdraw, false);

      await (
        await fixture.doubleDeposit
          .connect(fixture.opponent)
          .agreeWithdraw(0n, true)
      ).wait();
      item = await fixture.doubleDeposit.getSecDep(0n);
      assert.equal(item.oponentAgreeWithdraw, true);
    } finally {
      await closeFixture(fixture);
    }
  });

  it("auto-withdraws on the second approval, emits events, and returns ETH", async () => {
    const fixture = await deployFixture();
    try {
      const { initiatorAmount } = await createEthLock({
        ...fixture,
        oponentCanControl: true,
      });
      const contractAddress = await fixture.doubleDeposit.getAddress();
      const initiatorAddress = await fixture.initiator.getAddress();

      await (
        await fixture.doubleDeposit
          .connect(fixture.opponent)
          .agreeWithdraw(0n, true)
      ).wait();
      assert.equal(
        await fixture.ethers.provider.getBalance(contractAddress),
        initiatorAmount,
      );

      const initiatorBefore =
        await fixture.ethers.provider.getBalance(initiatorAddress);
      const tx = await fixture.doubleDeposit
        .connect(fixture.initiator)
        .agreeWithdraw(0n, true);
      const receipt = await tx.wait();
      const initiatorAfter =
        await fixture.ethers.provider.getBalance(initiatorAddress);
      const opponentAddress = await fixture.opponent.getAddress();
      const parsedLogs = receipt.logs
        .map((log) => {
          try {
            return fixture.doubleDeposit.interface.parseLog(log);
          } catch {
            return null;
          }
        })
        .filter(Boolean);

      assert.equal(
        parsedLogs.some(
          (log) =>
            log.name === "withdrawAgreement" &&
            log.args.initiator === initiatorAddress &&
            log.args.oponent === opponentAddress &&
            log.args.index === 0n &&
            log.args.action === true,
        ),
        true,
      );
      assert.equal(parsedLogs.some((log) => log.name === "withdraw"), true);
      assert.equal(
        initiatorAfter - initiatorBefore,
        initiatorAmount - (await receiptGasCost(receipt)),
      );
      assert.equal(await fixture.ethers.provider.getBalance(contractAddress), 0n);

      const item = await fixture.doubleDeposit.getSecDep(0n);
      assert.equal(item.initiator, ZERO_ADDRESS);
    } finally {
      await closeFixture(fixture);
    }
  });
});

describe("DoubleDeposit ETH opponent deposit lifecycle", () => {
  it("accepts exact opponent deposit and rejects invalid deposit attempts", async () => {
    const fixture = await deployFixture();
    try {
      const { opponentAmount } = await createEthLock(fixture);

      await expectRevert(
        fixture.doubleDeposit.connect(fixture.opponent).oponentDepositEth(99n, {
          value: opponentAmount,
        }),
        "bad index",
      );
      await expectRevert(
        fixture.doubleDeposit.connect(fixture.outsider).oponentDepositEth(0n, {
          value: opponentAmount,
        }),
        "not oponent",
      );
      await expectRevert(
        fixture.doubleDeposit.connect(fixture.opponent).oponentDepositEth(0n, {
          value: opponentAmount - 1n,
        }),
        "not enough eth",
      );

      await (
        await fixture.doubleDeposit.connect(fixture.opponent).oponentDepositEth(0n, {
          value: opponentAmount,
        })
      ).wait();
      const item = await fixture.doubleDeposit.getSecDep(0n);
      assert.equal(item.oponentDeposit, true);

      await expectRevert(
        fixture.doubleDeposit.connect(fixture.opponent).oponentDepositEth(0n, {
          value: opponentAmount,
        }),
        "already deposited",
      );
    } finally {
      await closeFixture(fixture);
    }
  });

  it("refunds opponent ETH overpayment and returns both sides on withdraw", async () => {
    const fixture = await deployFixture();
    try {
      const { initiatorAmount, opponentAmount } = await createEthLock(fixture);
      const opponentAddress = await fixture.opponent.getAddress();
      const contractAddress = await fixture.doubleDeposit.getAddress();
      const overpay = fixture.ethers.parseEther("0.2");
      const opponentBefore = await fixture.ethers.provider.getBalance(opponentAddress);

      const depositTx = await fixture.doubleDeposit
        .connect(fixture.opponent)
        .oponentDepositEth(0n, { value: opponentAmount + overpay });
      const depositReceipt = await depositTx.wait();
      const opponentAfterDeposit =
        await fixture.ethers.provider.getBalance(opponentAddress);

      assert.equal(
        opponentBefore - opponentAfterDeposit,
        opponentAmount + (await receiptGasCost(depositReceipt)),
      );
      assert.equal(
        await fixture.ethers.provider.getBalance(contractAddress),
        initiatorAmount + opponentAmount,
      );

      const opponentBeforeWithdraw =
        await fixture.ethers.provider.getBalance(opponentAddress);
      await (
        await fixture.doubleDeposit.connect(fixture.initiator).withdrawBoth(0n)
      ).wait();
      const opponentAfterWithdraw =
        await fixture.ethers.provider.getBalance(opponentAddress);

      assert.equal(opponentAfterWithdraw - opponentBeforeWithdraw, opponentAmount);
      assert.equal(await fixture.ethers.provider.getBalance(contractAddress), 0n);
    } finally {
      await closeFixture(fixture);
    }
  });
});
