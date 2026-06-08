# TrustLock on Base Mainnet

TrustLock is a frontend for the `DoubleDeposit` smart contract deployed on Base Mainnet. It lets two addresses create a two-party lock with ETH or an ERC-20 token, lets the opponent add their planned deposit, and lets the initiator trigger the return of funds.

The frontend supports Base Mainnet only. It does not run or depend on a local Hardhat node.

## Production Contract

- Network: Base Mainnet
- Chain ID: `8453`
- Contract: `0x919C3Ae408cdEDeBe955CF29D9eD6E7ef6Cb63B8`
- Deployment transaction: `0x041d43770b45f2a9c737b5903a18a8ced33ad96c0ac922bbd3520265f6d540a2`
- Explorer: `https://base.blockscout.com/address/0x919C3Ae408cdEDeBe955CF29D9eD6E7ef6Cb63B8`

For ERC-20 approvals, this contract address is the only valid TrustLock spender:

```text
0x919C3Ae408cdEDeBe955CF29D9eD6E7ef6Cb63B8
```

Never approve a wallet address, token address, router address, or any other address for TrustLock actions.

## What The Smart Contract Does

`createEth(address _oponent, uint128 _planedAmountOponent)` creates a native ETH lock. The initiator sends their ETH deposit as `msg.value`, the contract stores the opponent address and planned opponent amount, and emits `create`.

`createErc20(address _coin, address _oponent, uint128 _AmountInitiator, uint128 _planedAmountOponent)` creates an ERC-20 lock. Before calling it, the initiator must approve the TrustLock contract for the initiator amount. The contract then pulls exactly that amount with `transferFrom`, stores the lock, and emits `create`.

`oponentDepositEth(uint256 index)` lets only the stored opponent add their ETH deposit. The opponent sends the planned amount as `msg.value`. If they send too much ETH, the contract immediately refunds the extra amount.

`oponentDepositErc20(uint256 index)` lets only the stored opponent add their ERC-20 deposit. Before calling it, the opponent must approve the TrustLock contract for the planned opponent amount. The contract pulls exactly that amount with `transferFrom` and emits `oponent`.

`withdrawBoth(uint256 index)` can be called only by the initiator. It deletes the storage cell and returns the initiator deposit. If the opponent already deposited, it also returns the opponent deposit. It emits `withdraw`.

`getSecDep(uint256 index)` reads the current live storage state for a lock index. Withdrawn locks remain visible in historical events, but their storage cell is zeroed.

## ERC-20 Approval Safety

ERC-20 approval does not transfer tokens by itself. It only records permission in the token contract:

```text
owner = your wallet
spender = 0x919C3Ae408cdEDeBe955CF29D9eD6E7ef6Cb63B8
amount = the amount needed for this TrustLock action
```

Tokens move only later, when you confirm a transaction that calls `createErc20` or `oponentDepositErc20`. Inside those functions, the smart contract calls `transferFrom`.

The smart contract cannot pull ERC-20 funds unless you first approved it. The frontend cannot move ETH or tokens by itself. Every state-changing action requires a wallet confirmation from you.

## Frontend Features

- Connect injected wallets through EIP-6963, with legacy `window.ethereum` fallback.
- Optionally connect through WalletConnect when `VITE_WALLETCONNECT_PROJECT_ID` is configured.
- Force wallet sessions onto Base Mainnet.
- Update the connected account when the wallet emits `accountsChanged`.
- Rebuild the active lock feed from contract events.
- Create ETH locks in one transaction.
- Create ERC-20 locks through approve then create.
- Let opponents approve/deposit ERC-20 or deposit ETH.
- Let initiators withdraw both sides.
- Read custom ERC-20 metadata from-chain.
- Warn when the opponent is a smart contract that may reject ETH transfers.

## Development

Install dependencies:

```bash
npm install
```

Run the frontend:

```bash
npm run dev
```

Run tests:

```bash
npm run test:ui
```

Build production assets:

```bash
npm run build
```

Compile the Solidity contract if needed:

```bash
npm run compile
```

Deploy scripts still exist for Base deployment, but the frontend does not start a local Hardhat node:

```bash
npm run deploy:base
```

## Environment Variables

`VITE_WALLETCONNECT_PROJECT_ID` is optional. If it is missing, WalletConnect is hidden and injected wallets still work.

`VITE_TRUSTLOCK_START_BLOCK` is optional but recommended. It lets the event feed start scanning from the deployment block instead of scanning all Base history.

`VITE_BASE_RPC_URL` is optional. It overrides the public Base RPC used in wallet metadata.

## Event Feed

The contract does not expose `getMyDeposits(address)`. The frontend reconstructs active locks by reading `create`, `oponent`, and `withdraw` events where the connected wallet was either initiator or opponent. Events identify candidate lock indexes, and `getSecDep(index)` gives the current live state.

Withdrawn locks are removed from the active feed because `withdrawBoth` emits `withdraw` and zeroes the storage cell.
