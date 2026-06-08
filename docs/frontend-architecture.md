# TrustLock Frontend Architecture

This document explains how the Base-only TrustLock frontend is organized and how each function flow uses ethers.js. It is developer documentation, not a security audit.

## Layers

`src/app/App.jsx` composes the application. It owns global UI state, wallet state, busy state, notices, and connects hooks to presentational components.

`src/config/` contains constants. `base.js` defines Base Mainnet metadata and the canonical TrustLock contract address. `tokens.js` defines the Base-only asset list.

`src/contracts/` exposes ABI and deployment metadata. The DoubleDeposit ABI is imported from `deployments/base/DoubleDeposit.abi.json`.

`src/blockchain/` contains wallet and contract adapters. These modules know about EIP-1193, WalletConnect, `BrowserProvider`, `Contract`, chain switching, and bytecode checks.

`src/features/locks/` contains TrustLock behavior. Hooks manage create flow, allowances, feed loading, and lock actions. `depositModel.js` contains pure functions for event merging, role detection, status detection, and action selection.

`src/components/` contains presentational UI. Components receive data and callbacks; they do not create ethers providers or contracts.

`src/utils/` contains formatting, parsing, and error helpers.

## Wallet Flow

```text
discoverInjectedWallets(setWallets)
  listen for eip6963:announceProvider
  request EIP-6963 provider announcements
  add legacy window.ethereum if present

connectSelectedProvider(eip1193Provider)
  eth_requestAccounts
  ensureBaseNetwork(eip1193Provider)
  BrowserProvider(eip1193Provider, "any")
  signer = provider.getSigner()
  network = provider.getNetwork()
  account = signer.getAddress()
  set connection
```

`ensureBaseNetwork` reads `eth_chainId`. If the wallet is not on Base Mainnet, it calls `wallet_switchEthereumChain` with `0x2105`. If the wallet returns `4902`, it calls `wallet_addEthereumChain` with Base metadata.

The app subscribes to `accountsChanged`, `chainChanged`, and `disconnect` on the active EIP-1193 provider. When the account changes, the app rebuilds provider, signer, account, and chain state. If the wallet returns no accounts, the app clears connection state, feed state, allowance state, and form-sensitive modal state.

## Contract Safety

Before any state-changing TrustLock action, the app calls:

```text
provider.getCode(0x919C3Ae408cdEDeBe955CF29D9eD6E7ef6Cb63B8)
```

If the result is `0x`, actions are blocked. This prevents signing transactions against an empty or wrong address.

Provider reads use `BrowserProvider` and read-only `Contract` instances. Transactions use signer-backed `Contract` instances. The frontend cannot move funds without the wallet showing a transaction confirmation.

## ETH Lock Flow

```text
user selects ETH
user enters opponent address, initiator amount, opponent amount
parse initiator amount with parseUnits(amount, 18)
parse opponent amount with parseUnits(amount, 18)
if opponent has bytecode:
  show risk modal
doubleDeposit = new Contract(address, abi, signer)
tx = doubleDeposit.createEth(opponent, opponentAmount, { value: initiatorAmount })
await tx.wait()
reload feed
```

ETH movement happens because the user confirms a transaction with `msg.value`.

## ERC-20 Create Flow

```text
user selects known ERC-20 or custom ERC-20
if custom:
  provider.getCode(tokenAddress)
  token.name()
  token.symbol()
  token.decimals()
parse initiator amount with token decimals
allowance = token.allowance(account, TrustLockAddress)
if allowance < initiator amount:
  tx = token.approve(TrustLockAddress, initiatorAmount)
  await tx.wait()
  re-read allowance
if allowance is sufficient:
  tx = doubleDeposit.createErc20(token, opponent, initiatorAmount, opponentAmount)
  await tx.wait()
  reload feed
```

Approval updates token allowance only. Tokens move later, inside `createErc20`, when the contract calls `transferFrom(account, TrustLockAddress, initiatorAmount)`.

## Opponent Deposit Flow

For ETH:

```text
opponent sees lock in feed
tx = doubleDeposit.oponentDepositEth(index, { value: plannedAmountOponent })
await tx.wait()
reload feed
```

For ERC-20:

```text
allowance = token.allowance(account, TrustLockAddress)
if allowance < plannedAmountOponent:
  tx = token.approve(TrustLockAddress, plannedAmountOponent)
  await tx.wait()
  re-read allowance
tx = doubleDeposit.oponentDepositErc20(index)
await tx.wait()
reload feed
```

The amount is not passed to `oponentDepositErc20`; the contract reads the planned amount from storage and pulls exactly that amount.

## Withdraw Flow

```text
if connected account is initiator:
  show Withdraw action
tx = doubleDeposit.withdrawBoth(index)
await tx.wait()
reload feed
```

Only the initiator can call `withdrawBoth`. The contract returns the initiator deposit and, if present, the opponent deposit. The storage cell is zeroed after withdraw.

## Event Feed Flow

The contract has no `getMyDeposits(account)` view. The frontend rebuilds active locks from events:

```text
if no provider or account:
  set deposits = []

assert TrustLock bytecode exists
contract = read-only DoubleDeposit contract

filters = [
  create(account, null),
  create(null, account),
  oponent(account, null),
  oponent(null, account),
  withdraw(account, null),
  withdraw(null, account)
]

logs = query each filter from TRUSTLOCK_START_BLOCK to latest
dedupe logs by transactionHash + log index
group logs by deposit index
drop groups containing withdraw
sort newest first

for each remaining index:
  secdep = getSecDep(index)
  if secdep.initiator == address(0):
    skip deleted cell
  normalize secdep tuple into frontend deposit object

set deposits
```

Events provide the historical map of indexes. `getSecDep(index)` provides the current live state.

## Important Safety Notes

The only valid TrustLock ERC-20 spender is:

```text
0x919C3Ae408cdEDeBe955CF29D9eD6E7ef6Cb63B8
```

The frontend never asks users to approve any other address for TrustLock actions.

The smart contract cannot pull ERC-20 tokens unless the user first approves it. The frontend cannot pull ERC-20 tokens at all. ETH and ERC-20 movement occurs only after the user confirms a wallet transaction that calls a contract function.

If the opponent is a smart contract, ETH withdraw can fail if that opponent contract rejects ETH transfers. The UI checks `provider.getCode(opponent)` and warns before creating such a lock.
