import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { network } from "hardhat";

const ABI_DIR = path.join("deployments", "base");
const LOCAL_DEPLOYMENT_DIR = path.join("deployments", "local");
const LOCAL_RPC_URL = "http://127.0.0.1:8545";
const LOCAL_CHAIN_ID = 31337;
const LOCAL_CHAIN_ID_HEX = "0x7a69";
const LOCAL_USDT = "0x1000000000000000000000000000000000000001";
const LOCAL_USDC = "0x1000000000000000000000000000000000000002";
const LOCAL_EURC = "0x1000000000000000000000000000000000000003";

async function main() {
  const connection = await network.connect("localhost");
  const { ethers } = connection;
  const [deployer] = await ethers.getSigners();

  if (deployer === undefined) {
    throw new Error("No local deployer signer is available.");
  }

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Network: ${connection.networkName} (${LOCAL_CHAIN_ID})`);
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

  console.log("Deploying local CreatorAccess...");
  const creatorAccess = await CreatorAccess.deploy(
    LOCAL_USDT,
    LOCAL_USDC,
    LOCAL_EURC,
  );
  await creatorAccess.waitForDeployment();

  const creatorAccessAddress = await creatorAccess.getAddress();
  const creatorAccessDeploymentTx = creatorAccess.deploymentTransaction();
  console.log(`CreatorAccess deployed to: ${creatorAccessAddress}`);

  console.log("Deploying local DoubleDeposit...");
  const doubleDeposit = await DoubleDeposit.deploy(creatorAccessAddress);
  await doubleDeposit.waitForDeployment();

  const doubleDepositAddress = await doubleDeposit.getAddress();
  const doubleDepositDeploymentTx = doubleDeposit.deploymentTransaction();
  console.log(`DoubleDeposit deployed to: ${doubleDepositAddress}`);

  await mkdir(ABI_DIR, { recursive: true });
  await mkdir(LOCAL_DEPLOYMENT_DIR, { recursive: true });
  await writeFile(
    path.join(ABI_DIR, "CreatorAccess.abi.json"),
    `${CreatorAccess.interface.formatJson()}\n`,
  );
  await writeFile(
    path.join(ABI_DIR, "DoubleDeposit.abi.json"),
    `${DoubleDeposit.interface.formatJson()}\n`,
  );
  await writeFile(
    path.join(LOCAL_DEPLOYMENT_DIR, "CreatorAccess.address.json"),
    `${JSON.stringify(
      {
        network: "localhost",
        chainId: LOCAL_CHAIN_ID,
        contractName: "CreatorAccess",
        address: creatorAccessAddress,
        owner: deployer.address,
        tokens: {
          usdt: LOCAL_USDT,
          usdc: LOCAL_USDC,
          eurc: LOCAL_EURC,
        },
        deploymentTransaction: creatorAccessDeploymentTx?.hash ?? null,
      },
      null,
      2,
    )}\n`,
  );
  await writeFile(
    path.join(LOCAL_DEPLOYMENT_DIR, "DoubleDeposit.address.json"),
    `${JSON.stringify(
      {
        network: "localhost",
        chainId: LOCAL_CHAIN_ID,
        contractName: "DoubleDeposit",
        address: doubleDepositAddress,
        creatorAccessAddress,
        deploymentTransaction: doubleDepositDeploymentTx?.hash ?? null,
      },
      null,
      2,
    )}\n`,
  );
  await writeFile(
    ".env.local",
    [
      `VITE_DOUBLE_DEPOSIT_ADDRESS=${doubleDepositAddress}`,
      `VITE_CREATOR_ACCESS_ADDRESS=${creatorAccessAddress}`,
      `VITE_BASE_RPC_URL=${LOCAL_RPC_URL}`,
      `VITE_BASE_CHAIN_ID=${LOCAL_CHAIN_ID}`,
      `VITE_BASE_CHAIN_ID_HEX=${LOCAL_CHAIN_ID_HEX}`,
      "VITE_BASE_CHAIN_NAME=Hardhat Local",
      "VITE_BASE_EXPLORER_URL=",
      "VITE_TRUSTLOCK_START_BLOCK=0",
      "",
    ].join("\n"),
  );

  console.log("Local deployment files updated.");
  console.log(".env.local updated for Vite.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
