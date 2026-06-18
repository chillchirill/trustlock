import dotenv from "dotenv";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { network } from "hardhat";

dotenv.config({ override: true });

const PLACEHOLDER_MNEMONIC =
  "word1 word2 word3 word4 word5 word6 word7 word8 word9 word10 word11 word12";

const DEPLOYMENT_DIR = path.join("deployments", "base");
const BASE_USDT = "0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2";
const BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const BASE_EURC = "0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42";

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

  const CreatorAccess = await ethers.getContractFactory(
    "CreatorAccess",
    deployer,
  );
  const DoubleDeposit = await ethers.getContractFactory(
    "DoubleDeposit",
    deployer,
  );

  console.log("Deploying CreatorAccess...");

  const creatorAccess = await CreatorAccess.deploy(BASE_USDT, BASE_USDC, BASE_EURC);
  await creatorAccess.waitForDeployment();

  const creatorAccessAddress = await creatorAccess.getAddress();
  const creatorAccessDeploymentTx = creatorAccess.deploymentTransaction();

  console.log(`CreatorAccess deployed to: ${creatorAccessAddress}`);
  console.log("Deploying DoubleDeposit...");

  const doubleDeposit = await DoubleDeposit.deploy(creatorAccessAddress);
  await doubleDeposit.waitForDeployment();

  const address = await doubleDeposit.getAddress();
  const deploymentTx = doubleDeposit.deploymentTransaction();
  const creatorAccessAbiJson = CreatorAccess.interface.formatJson();
  const abiJson = DoubleDeposit.interface.formatJson();

  await mkdir(DEPLOYMENT_DIR, { recursive: true });
  await writeFile(
    path.join(DEPLOYMENT_DIR, "CreatorAccess.abi.json"),
    `${creatorAccessAbiJson}\n`,
  );
  await writeFile(
    path.join(DEPLOYMENT_DIR, "CreatorAccess.address.json"),
    `${JSON.stringify(
      {
        network: "base",
        chainId: 8453,
        contractName: "CreatorAccess",
        address: creatorAccessAddress,
        owner: deployer.address,
        tokens: {
          usdt: BASE_USDT,
          usdc: BASE_USDC,
          eurc: BASE_EURC,
        },
        deploymentTransaction: creatorAccessDeploymentTx?.hash ?? null,
      },
      null,
      2,
    )}\n`,
  );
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
        creatorAccessAddress,
        deploymentTransaction: deploymentTx?.hash ?? null,
      },
      null,
      2,
    )}\n`,
  );

  console.log(
    `CreatorAccess ABI saved to: ${path.join(
      DEPLOYMENT_DIR,
      "CreatorAccess.abi.json",
    )}`,
  );
  console.log(
    `CreatorAccess address saved to: ${path.join(
      DEPLOYMENT_DIR,
      "CreatorAccess.address.json",
    )}`,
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

  if (creatorAccessDeploymentTx !== null) {
    console.log(`CreatorAccess deployment tx: ${creatorAccessDeploymentTx.hash}`);
  }

  if (deploymentTx !== null) {
    console.log(`DoubleDeposit deployment tx: ${deploymentTx.hash}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
