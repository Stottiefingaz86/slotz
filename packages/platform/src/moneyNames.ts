import type { Tx } from './types.js';

/** what a money row was, in plain words (Player 360 and the player's own Transactions) */
export function moneyLabel(t: Pick<Tx, 'type' | 'note' | 'amount'>): string {
  const n = t.note ?? '';
  if (t.type === 'deposit') return 'Deposit';
  if (t.type === 'withdraw') return 'Withdrawal';
  if (t.type === 'pack') return 'Booster pack bought';
  if (t.type === 'packSell') return 'Booster pack sold back';
  if (t.type === 'rollback') return 'Bet refunded';
  if (t.type === 'bet') return 'Bet';
  if (t.type === 'win') return 'Win';
  if (/^tournament-prize:/.test(n)) return 'Tournament prize';
  if (/^tournament-rebuy:/.test(n)) return 'Tournament rebuy';
  if (/^tournament:/.test(n)) return 'Tournament entry';
  if (/^refund:/.test(n)) return 'Refund by staff';
  if (/^raffle:/.test(n)) return 'Raffle prize';
  if (/^rain:/.test(n)) return t.amount < 0 ? 'Made it rain' : 'Rain';
  if (/^entry:/.test(n)) return 'Rain entry';
  if (/^tip/i.test(n)) return t.amount < 0 ? 'Tip sent' : 'Tip received';
  if (/^mission:/.test(n)) return 'Mission reward';
  if (/^chest:/.test(n)) return 'Mission chest';
  if (/^race:/.test(n)) return 'Race prize';
  if (/^level/.test(n)) return 'Level-up reward';
  if (/^commission/.test(n)) return 'Referral commission';
  if (/^reward:/.test(n)) return 'Reward claimed';
  if (/^gift/.test(n)) return 'Gift from the team';
  if (/^campaign/.test(n)) return 'Campaign bonus';
  if (/^survey/.test(n)) return 'Survey reward';
  if (/test account opening balance/.test(n)) return 'Test account opening balance';
  return t.amount < 0 ? 'Taken back by staff' : 'Given by staff';
}
