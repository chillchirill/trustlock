import doubleDepositAbi from "../../deployments/base/DoubleDeposit.abi.json";

export const DOUBLE_DEPOSIT_ABI = doubleDepositAbi;

export const ERC20_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address account) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
];
