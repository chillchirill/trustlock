import dotenv from "dotenv";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { network } from "hardhat";

dotenv.config({ override: true });

const PLACEHOLDER_MNEMONIC =
  "word1 word2 word3 word4 word5 word6 word7 word8 word9 word10 word11 word12";

const DEPLOYMENT_DIR = path.join("deployments", "base");

function validateMnemonic() {
  const mnemonic = process.env.MNEMONIC?.trim() ?? "";
  const words = mnemonic.split(/\s+/).filter(Boolean);

  if (mnemonic.length === 0 || mnemonic === PLACEHOLDER_MNEMONIC) {
    throw new Error(
      "Set MNEMONIC in .env to the real 12-word deployer seed before deploying to Base Mainnet.",
    );
  }

  if (words.length !== 12) {
    throw new Error("MNEMONIC must contain exactly 12 words.");
  }
}

async function main() {
  validateMnemonic();

  const connection = await network.connect();
  const { ethers } = connection;
  const [deployer] = await ethers.getSigners();

  if (deployer === undefined) {
    throw new Error("No deployer signer is available. Check MNEMONIC in .env.");
  }

  const balance = await ethers.provider.getBalance(deployer.address);

  console.log(`Network: Base Mainnet (${connection.networkName})`);
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Balance: ${ethers.formatEther(balance)} ETH`);

  const DoubleDeposit = await ethers.getContractFactory(
    "DoubleDeposit",
    deployer,
  );

  console.log("Deploying DoubleDeposit...");

  const doubleDeposit = await DoubleDeposit.deploy();
  await doubleDeposit.waitForDeployment();

  const address = await doubleDeposit.getAddress();
  const deploymentTx = doubleDeposit.deploymentTransaction();
  const abiJson = DoubleDeposit.interface.formatJson();

  await mkdir(DEPLOYMENT_DIR, { recursive: true });
  await writeFile(
    path.join(DEPLOYMENT_DIR, "DoubleDeposit.abi.json"),
    `${abiJson}\n`,
  );
  await writeFile(
    path.join(DEPLOYMENT_DIR, "DoubleDeposit.address.json"),
    `${JSON.stringify(
      {
        network: "base",
        chainId: 8453,
        contractName: "DoubleDeposit",
        address,
        deploymentTransaction: deploymentTx?.hash ?? null,
      },
      null,
      2,
    )}\n`,
  );

  console.log(`DoubleDeposit deployed to: ${address}`);
  console.log(
    `ABI saved to: ${path.join(DEPLOYMENT_DIR, "DoubleDeposit.abi.json")}`,
  );
  console.log(
    `Address saved to: ${path.join(
      DEPLOYMENT_DIR,
      "DoubleDeposit.address.json",
    )}`,
  );

  if (deploymentTx !== null) {
    console.log(`Deployment tx: ${deploymentTx.hash}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
