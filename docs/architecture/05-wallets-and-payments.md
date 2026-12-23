# 5. Wallets and payments

## Two kinds of wallet

| | Internal wallet (`InternalWallet`, `wallet.ts`) | Seamless wallet (`SeamlessWallet`, `wallet.ts`) |
|---|---|---|
| Who holds the money | We do, in `accounts` | The operator, in their own system |
| Used by | The house (Raw Casino) and any operator on `walletMode: 'internal'` | B2B operators on `walletMode: 'seamless'` |
| Balance | `accounts` record `<playerId>\|<currency>`, integer micros | We ask `POST {walletUrl}/balance` |
| Bet / win / rollback | Read, add, write the account, refuse to go below zero | `POST {walletUrl}/debit|credit|rollback`, HMAC-signed, 8 s timeout, same `txId` on retries |
| Deposits, withdrawals, cash requests | Ours (below) | The operator's own cashier |

Both are called through `Platform.wallet(op)`. Every call carries a `txId` that is stable across retries
(`<roundId>:bet`, `<roundId>:win`, `<roundId>:rb`, …), so a retried call never moves money twice: the internal wallet
returns the earlier result if that `txId` is already `ok`, and operators must do the same.

**Concurrency:** a balance change is read → add → write. The callers lock different things (a game session, a
player's sports bets, a claim), so the internal wallet also queues every change to one account in order, inside the
server process. This was added on 23 Dec 2026 after a test with database-like delays showed two game tabs could lose
one of two overlapping bets (`test/walletRace.test.ts`). With more than one server instance the balance change has to
become one SQL statement; see [Scaling](17-scaling-and-internal-services.md#2-balances-across-instances).

## Records

| Table | Holds |
|---|---|
| `accounts` | the balance per player and currency |
| `txs` | every money movement: `bet`, `win`, `rollback`, `deposit`, `withdraw`, `adjust`, `pack`, `packSell`; status `ok`, `pending` or `failed`; `balanceAfter` |
| `ledger` | one hash-chained entry per movement and per change of its state ([Database](03-database.md#hash-chains-ledger-and-audit-log)) |
| `rounds` | each bet's stake, win and state |
| `payments` | deposits and withdrawals with their network, confirmations, approvals and checks |
| `cashRequests` | players' requests for cash while there is no cashier |
| `settings.approvals` | balance changes waiting for a second person |

Before 23 Dec 2026, deposits, withdrawals, staff balance changes, refunds, and every reward, tip, rain, tournament
fee and campaign payout were written to `txs` but not to the ledger. They now are (`recordTx` in `platform.ts`). Ledger entries from before that date cover bets, wins and
packs only.

## How a real-money bet moves money

```mermaid
sequenceDiagram
  participant G as Game call (locked on its session)
  participant P as Platform
  participant W as Wallet
  participant DB as Database
  G->>P: play / diceBet / sportsPlace …
  P->>P: play limits (responsible gambling), bet limits, game open?
  P->>DB: round (status open)
  P->>W: debit stake, txId round:bet
  alt debit fails
    W-->>P: error (e.g. INSUFFICIENT_FUNDS, wallet down)
    P->>W: rollback, txId round:rb (only if the debit may have happened)
    P->>DB: round failed / rolledBack
  else debit ok
    P->>DB: tx bet ok + ledger entry, round debited
    P->>W: credit win, txId round:win
    alt credit fails
      P->>DB: tx win pending (retried every 15 s by the retry job)
    else credit ok
      P->>DB: tx win ok + ledger entry, round closed
    end
  end
```

The `retry` job (every 15 s) pays pending wins and rollbacks with back-off. A win still unpaid raises the critical
alert "wins not paid yet". The `recovery` job (every 30 s) repairs rounds left mid-way by a restart.

## Deposits

**Today there is no cashier connected.** Money reaches players in two ways:

1. **Cash requests** (Money → Cash requests): a player asks for cash from their wallet. Settings
   (`CASH_REQUEST_DEFAULTS`): on, mode `auto`, $100 per request, once every 24 hours, withdrawals off. In `auto` mode
   the cash is given at once; in `manual` mode staff give or decline each one (an alert `cash.request` and a sound in the
   back office). Switching to `auto` gives every pending request. Given cash is credited like a deposit
   (`creditDeposit`), so the welcome offer and deposit campaigns apply. Lock: `cashreq:<id>`, `cashgive:<id>`.
2. **Test deposits** (only when `settings.testDeposits` is on; off on the live site): the real flow played out on a
   timer, so the cashier screens can be tried.

**The deposit flow built for a real cashier** (`startDeposit`, `confirmPayment`, `settlePayments`, `payments.ts`):

1. The player picks a coin and network (USDT on Ethereum, Tron, BNB Smart Chain, Solana; USDC; BTC; ETH and Base;
   LTC; SOL; DOGE; BCH; XRP with a tag; TRX) or card. Amount $1 to $10,000. Play limits are checked.
2. A `payments` record is made: `pending`, with the confirmations that network needs (BTC 1, ETH 12, TRX 20, BSC 15,
   SOL 1, LTC 3, DOGE 6, BCH 3, XRP 1, Base 10; card 1).
3. The provider reports progress to `confirmPayment(id, confirmations, txHash)`; when enough are in, the deposit is
   credited once (lock `pay:<id>`): balance, `txs` deposit, ledger, the `deposit.made` event, first-deposit (FTD)
   handling and the welcome offer.
4. The `payments` job (every 3 s) moves test deposits along; real ones move only when their provider reports.

**What a real cashier needs to add:** a provider integration that creates a deposit address or card session per
player and calls `confirmPayment` from a verified webhook. The webhook route doesn't exist yet. Deposit addresses are
not generated today.

## Withdrawals

Off until the cashier exists (`withdrawalsOff`; players see "Withdrawals open when our cashier goes live"). The flow is
built and tested:

1. The player asks (`requestWithdrawal`): minimum $10 (`money.minWithdrawUsd`), a valid address for the coin and
   network, a confirmed email, their text or app code if they use 2-step, at most 3 waiting at once. Lock
   `wallet:<operator>:<player>`.
2. The money leaves their balance at once (a `withdraw` tx), so it can't be played or asked for twice.
3. Checks are worked out and kept on the withdrawal for staff: first withdrawal, large amount, ID not checked, new
   address, device shared with another account, played less than their last deposit (also an `aml` alert).
4. Staff approve or reject in Money → Withdrawals. At or above `money.twoApprovalUsd` ($1,000) two different people must
   approve; the last approval sends it. **No payout provider is connected:** sending records a test transaction id.
5. Rejected or cancelled by the player before approval, the money goes back (a `withdraw` tx with a positive amount).
6. Withdrawals waiting over 24 hours raise the `wdold` alert.

## Staff balance changes and refunds

| Action | Rule |
|---|---|
| Change a balance (Player 360) | Needs `wallet:adjust` and a reason. Under $500 (`money.adjustApprovalUsd`) it happens at once; from $500 it waits in `settings.approvals` for a second staff member (`decideApproval`) and raises the `approval` alert |
| Gift cash or free spins (Player 360) | `marketing:write`; counted as bonus cost |
| Refund a bet or pack buy | `wallet:adjust`, a reason, once per transaction (lock `refund:<player>`) |
| Give or decline a cash request | `wallet:adjust` |

Every one is in the audit log with who and why, and in the ledger.

## Player-to-player money

- **Tips** (`sendTip`): from a fully verified account (confirmed email and mobile number), $1 to $1,000 a tip, $500 a
  day, never during a break. Moved with two staff-style balance changes under the lock `tip:<id>`.
- **Chat rain** (`chatRain`): an amount split evenly between players who chatted in that room in the last 10 minutes.
  Same rules as tips. A large tip or rain raises the `tip.big` alert.
- **House rain** (`drawRains`, every 2 s): scheduled rains paid from the house to random joiners, drawn from a seed.

## Rewards paid to the balance

Reward claims (rakeback, level-up, weekly and monthly bonuses, the Daily Race), missions, tournament prizes and fees,
the raffle, rain, tips, promo codes, surveys, the mobile gift and campaigns all change the balance through
`adjustBalance`: a `txs` row of type `adjust` with the reason (`reward:rakeback`, `mission:<week>:<day>`, …), its
ledger entry and an audit entry. Wins inside games (including Bet Stacks boosted bets and free rounds) are ordinary
round credits. See [Rewards and promotions](08-rewards-and-promotions.md).

**Never below zero:** a balance change that would take the balance below zero is refused (`INSUFFICIENT_FUNDS`),
exactly like a bet. Callers check the balance first; the refusal covers a bet landing between that check and the
change (before 23 Dec 2026 the change stopped at zero instead, so a tip could take less than it gave).

## Reconciliation

- **Daily** (`reconcile` job, hourly): for every operator, yesterday (final) and today so far: totals per currency,
  pending and failed payments, unfinished rounds, and rounds whose stake or win doesn't equal the sum of their
  transactions. Saved in `recons`; shown in Partners → Reconciliation and System → Game server jobs.
- **Against an operator's report** (`reconcileImport`): their transaction list for a day matched against ours one by
  one.
- **Operator feeds:** `/v1/transactions`, `/v1/settlements` (the ledger after a cursor), `/v1/reports/daily`.

## Currencies

The casino runs in USDT. Amounts shown in USD convert with `settings.fxToUsd` (set in the back office; not fetched
from a price feed). Reports are in USD.
