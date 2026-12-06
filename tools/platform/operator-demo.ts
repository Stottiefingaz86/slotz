/**
 * Example operator integration: signs requests the way an operator would.
 *   OPERATOR_ID=mock OPERATOR_SECRET=sk_... RGS_URL=http://localhost:8080 npx tsx tools/platform/operator-demo.ts
 */
import { createHmac } from 'node:crypto';
const RGS = (process.env.RGS_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const OP = process.env.OPERATOR_ID!;
const SECRET = process.env.OPERATOR_SECRET!;

async function call(method: 'GET' | 'POST', path: string, body?: unknown) {
  const ts = String(Date.now());
  const raw = method === 'GET' ? path : JSON.stringify(body ?? {});
  const sig = createHmac('sha256', SECRET).update(`${ts}.${raw}`).digest('hex');
  const res = await fetch(RGS + path, { method, headers: { 'content-type': 'application/json', 'x-operator-id': OP, 'x-timestamp': ts, 'x-signature': sig }, body: method === 'POST' ? raw : undefined });
  return { status: res.status, body: await res.json() };
}

const games = await call('GET', '/v1/games');
console.log('games', games.status, games.body.games?.map((g: { id: string; rtp: number }) => `${g.id} rtp ${g.rtp}`));
const launch = await call('POST', '/v1/sessions', { playerId: 'player-42', gameId: 'thunder-herd', currency: 'USDT', lobbyUrl: 'https://casino.example/lobby' });
console.log('launch', launch.status, launch.body);
const session = launch.body.sessionId as string;
// what the game client does after loading the launch URL
const rpc = async (m: string, a: object) => (await fetch(`${RGS}/api/game/${m}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ session, ...a }) })).json();
const auth = await rpc('authenticate', {});
console.log('authenticate balance', auth.data?.balance, 'seed hash', auth.data?.fairness?.serverSeedHash?.slice(0, 16));
let last;
for (let i = 0; i < 5; i++) {
  const r = await rpc('play', { mode: 'base', bet: 1_000_000 });
  last = r.data?.round;
  console.log('play', r.error ?? `${last.id} win ${last.win / 1e6} balance ${r.data.balance / 1e6} events ${r.data.book?.events?.length}`);
}
const round = await call('GET', `/v1/rounds/${last.id}`);
console.log('round lookup', round.status, round.body.round?.status, 'verify', round.body.verify?.ok, 'replay', round.body.replayUrl);
const hist = await call('GET', '/v1/players/player-42/rounds?limit=3');
console.log('history', hist.status, hist.body.rounds?.length);
const bad = await fetch(RGS + '/v1/games', { headers: { 'x-operator-id': OP, 'x-timestamp': String(Date.now()), 'x-signature': 'deadbeef' } });
console.log('bad signature ->', bad.status, await bad.json());
