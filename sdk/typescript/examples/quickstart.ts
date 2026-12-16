// npx tsx examples/quickstart.ts   (set SLOTZI_URL, SLOTZI_OPERATOR, SLOTZI_SECRET)
import { SlotziClient, SlotziError, toMicros } from '@slotzi/operator-sdk';

const slotzi = new SlotziClient({ baseUrl: process.env.SLOTZI_URL!, operatorId: process.env.SLOTZI_OPERATOR!, secret: process.env.SLOTZI_SECRET! });

// 1. what can I offer?
for (const g of await slotzi.games.list()) console.log(g.id, g.name, `RTP ${g.rtp * 100}%`);

// 2. launch a game for a player (open launchUrl in an iframe or a new tab)
const { launchUrl } = await slotzi.sessions.create({ playerId: '88123', gameId: 'thunder-wheel', currency: 'USDT', lobbyUrl: 'https://casino.example/lobby' });
console.log('play:', launchUrl);

// 3. give 20 free spins at $1 (safe to retry thanks to externalRef)
const grant = await slotzi.freeRounds.grant({ playerId: '88123', campaignId: 'welcome-dec', gameIds: ['thunder-wheel'], currency: 'USDT', bet: toMicros(1), count: 20, expiresInDays: 7, externalRef: 'crm-55120' });
console.log('free spins:', grant.id);

// 4. follow every bet, win and refund as it happens: keep the cursor in your database
let cursor = 0;
for await (const s of slotzi.settlements.stream(cursor)) {
  console.log(s.type, s.amount, s.currency, 'for', s.playerId);
  cursor = s.seq;
}

// errors carry the RGS code
try {
  await slotzi.rounds.get('rnd_does_not_exist');
} catch (e) {
  if (e instanceof SlotziError) console.log('error', e.code, e.message);
}
