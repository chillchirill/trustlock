import dotenv from "dotenv";
import hardhatEthers from "@nomicfoundation/hardhat-ethers";
import { defineConfig } from "hardhat/config";

dotenv.config({ override: true });

const PLACEHOLDER_MNEMONIC =
  "word1 word2 word3 word4 word5 word6 word7 word8 word9 word10 word11 word12";

const mnemonic = process.env.MNEMONIC?.trim() ?? "";
const baseRpcUrl = process.env.BASE_RPC_URL?.trim() || "https://mainnet.base.org";

const baseAccounts =
  mnemonic.length > 0 && mnemonic !== PLACEHOLDER_MNEMONIC
    ? { mnemonic }
    : "remote";

export default defineConfig({
  plugins: [hardhatEthers],
  solidity: {
    profiles: {
      default: {
        version: "0.8.20",
      },
      production: {
        version: "0.8.20",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
    },
  },
  networks: {
    localhost: {
      type: "http",
      chainType: "l1",
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },
    base: {
      type: "http",
      chainType: "op",
      url: baseRpcUrl,
      chainId: 8453,
      accounts: baseAccounts,
    },
  },
});
