/**
 * Wallet test harness for operators: run it against your seamless wallet before go-live.
 *
 *   WALLET_URL=https://wallet.casino.example/slotzi \
 *   OPERATOR_ID=northstar OPERATOR_SECRET=sk_... \
 *   PLAYER_ID=test-player-1 CURRENCY=USDT \
 *   npx tsx tools/operator/wallet-check.ts
 *
 * Use a funded test player on a staging wallet: the check moves small amounts (0.01) and reverses them.
 * Try it first against our sandboxes: WALLET_URL=sandbox://reference (correct) or sandbox://naive (broken).
 * Exit code 0 = no failures.
 */
import { sandboxFetch, walletCheck } from '../../packages/platform/src/index.js';

const need = (k: string) => {
  const v = process.env[k];
  if (!v) {
    console.error(`missing ${k}`);
    process.exit(2);
  }
  return v;
};
const walletUrl = need('WALLET_URL');
const operatorId = need('OPERATOR_ID');
const secret = need('OPERATOR_SECRET');
const report = await walletCheck({
  walletUrl, operatorId, secret,
  playerId: process.env.PLAYER_ID ?? 'test-player-1',
  currency: process.env.CURRENCY ?? 'USDT',
  fetchImpl: sandboxFetch((id) => (id === operatorId ? secret : undefined)),
});
const mark = { pass: '\x1b[32m✓ pass\x1b[0m', warn: '\x1b[33m! warn\x1b[0m', fail: '\x1b[31m✗ fail\x1b[0m' };
console.log(`\nWallet check · ${walletUrl}\n`);
for (const r of report.results) console.log(`${mark[r.status]}  ${r.name.padEnd(42)} ${r.detail}${r.ms !== undefined ? `  (${r.ms} ms)` : ''}`);
console.log(`\n${report.passed} passed · ${report.warned} warnings · ${report.failed} failed · ${report.ms} ms\n${report.ok ? 'Ready for go-live checks.' : 'Fix the failures before go-live.'}\n`);
process.exit(report.ok ? 0 : 1);
