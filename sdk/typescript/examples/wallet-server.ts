// Seamless wallet: Slotzi calls POST {walletUrl}/balance | /debit | /credit | /rollback, signed.
import { createServer } from 'node:http';
import { verifyWalletRequest } from '@slotzi/operator-sdk';

// Your ledger. Rules: amounts are micros; one txId never moves money twice; a rollback of an unknown bet just answers the balance.
declare const wallet: {
  balance(player: string, cur: string): Promise<number>;
  debit(player: string, cur: string, amount: number, txId: string): Promise<number | null>; // null = not enough funds
  credit(player: string, cur: string, amount: number, txId: string, promo?: { grantId: string; campaignId: string }): Promise<number>;
  refund(player: string, cur: string, amount: number, txId: string, refTxId: string): Promise<number>;
};

createServer(async (req, res) => {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  const send = (status: number, body: unknown) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  let r;
  try {
    r = await verifyWalletRequest(process.env.SLOTZI_SECRET!, req.headers, raw);
  } catch {
    return send(401, { error: 'BAD_SIGNATURE' });
  }
  const op = req.url?.split('/').pop();
  if (op === 'balance') return send(200, { balance: await wallet.balance(r.playerId, r.currency) });
  if (op === 'debit') {
    const b = await wallet.debit(r.playerId, r.currency, r.amount!, r.txId!);
    return send(200, b === null ? { error: 'INSUFFICIENT_FUNDS' } : { balance: b });
  }
  if (op === 'credit') return send(200, { balance: await wallet.credit(r.playerId, r.currency, r.amount!, r.txId!, r.promo) });
  if (op === 'rollback') return send(200, { balance: await wallet.refund(r.playerId, r.currency, r.amount!, r.txId!, r.refTxId!) });
  send(404, { error: 'NOT_FOUND' });
}).listen(3001);
