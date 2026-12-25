import { can, dayOf, type JobName, type Permission, type Platform, type SafeUser } from './platform.js';
import { operatorApi } from './operatorApi.js';
import { EVENT_TYPES } from './crm.js';
import type { ListQuery } from './store.js';
import type { ReqMeta } from './security.js';
import { PlatformError, type GameEntry, type Operator, type Player, type Round, type AuditEntry, type Role } from './types.js';

/**
 * RPC surface for our own web apps (game client, lobby, back office).
 * The server mounts it at POST /api/{scope}/{method}; the browser demo calls it
 * in-process. Operator integrations use the signed REST API instead.
 */
export type Scope = 'game' | 'lobby' | 'admin';

/** the house operator our own lobby launches games for */
import { DEFAULT_TOURS } from './tournaments.js';
export const HOUSE = 'house';

type Args = Record<string, any>;
type Handler = (p: Platform, a: Args, ctx: { user?: SafeUser; token?: string; meta: ReqMeta }) => Promise<unknown>;

const maskOp = (op: Operator) => ({ ...op, secret: op.secret.slice(0, 6) + '…' + op.secret.slice(-4) });

const game: Record<string, Handler> = {
  authenticate: (p, a) => p.authenticate(a.session),
  play: (p, a) => p.play(a.session, { mode: a.mode, bet: a.bet, freeRoundId: a.freeRoundId ? String(a.freeRoundId) : undefined }),
  seen: (p, a) => p.seen(a.session, String(a.roundId ?? '')),
  setClientSeed: (p, a) => p.setClientSeed(a.session, String(a.clientSeed ?? '')),
  rotateSeed: (p, a) => p.rotateSeed(a.session),
  history: (p, a) => p.history(a.session, Math.min(100, a.limit ?? 50)),
  replay: (p, a) => p.replay(a.roundId),
  crashNext: (p, a) => p.crashNext(a.session),
  crashLive: (p, a) => p.crashLive(a.session),
  crashBet: (p, a) => p.crashBet(a.session, { bet: Number(a.bet), auto: Number(a.auto ?? 0), freeRoundId: a.freeRoundId ? String(a.freeRoundId) : undefined }),
  crashCancel: (p, a) => p.crashCancel(a.session),
  crashCashout: (p, a) => p.crashCashout(a.session),
  crashResult: (p, a) => p.crashResult(a.session),
  chickenState: (p, a) => p.chickenState(a.session),
  chickenStart: (p, a) => p.chickenStart(a.session, { bet: Number(a.bet), difficulty: a.difficulty as never, freeRoundId: a.freeRoundId ? String(a.freeRoundId) : undefined }),
  chickenStep: (p, a) => p.chickenStep(a.session),
  chickenCashout: (p, a) => p.chickenCashout(a.session),
  bjState: (p, a) => p.bjState(a.session),
  bjStart: (p, a) => p.bjStart(a.session, { bet: Number(a.bet), pp: Number(a.pp ?? 0), t21: Number(a.t21 ?? 0) }),
  bjAct: (p, a) => p.bjAct(a.session, a.action as never),
  scratchBet: (p, a) => p.scratchBet(a.session, { bet: Number(a.bet), freeRoundId: a.freeRoundId ? String(a.freeRoundId) : undefined }),
  crapsState: (p, a) => p.crapsState(a.session),
  crapsRoll: (p, a) => p.crapsRollDice(a.session, { table: a.table && typeof a.table === 'object' ? Object.fromEntries(Object.entries(a.table as Record<string, unknown>).map(([k, v]) => [String(k), Number(v)])) : {} }),
  rouletteBet: (p, a) => p.rouletteBet(a.session, { bets: Array.isArray(a.bets) ? (a.bets as { key: unknown; amount: unknown }[]).map((b) => ({ key: String(b.key), amount: Number(b.amount) })) : [], freeRoundId: a.freeRoundId ? String(a.freeRoundId) : undefined }),
  diceBet: (p, a) => p.diceBet(a.session, { bet: Number(a.bet), mode: a.mode as never, points: Array.isArray(a.points) ? (a.points as unknown[]).map(Number) : undefined, target: a.target === undefined ? undefined : Number(a.target), over: a.over === true, freeRoundId: a.freeRoundId ? String(a.freeRoundId) : undefined }),
  coinflipBet: (p, a) => p.coinflipBet(a.session, { bet: Number(a.bet), side: a.side as never, coins: Number(a.coins), atLeast: Number(a.atLeast), freeRoundId: a.freeRoundId ? String(a.freeRoundId) : undefined }),
  wheelBet: (p, a) => p.wheelBet(a.session, { bet: Number(a.bet), risk: a.risk as never, segments: Number(a.segments), freeRoundId: a.freeRoundId ? String(a.freeRoundId) : undefined }),
  plinkoBet: (p, a) => p.plinkoBet(a.session, { bet: Number(a.bet), risk: a.risk as never, rows: Number(a.rows), freeRoundId: a.freeRoundId ? String(a.freeRoundId) : undefined }),
};

const lobby: Record<string, Handler> = {
  async games(p, a, c) {
    const set = await p.settings();
    const all = await p.games();
    const op = await p.operator(HOUSE);
    const brand = await p.brand(HOUSE);
    const orig = await p.originalIds();
    // the house lobby also shows games still in development, flagged; in-house games carry the white-label name
    return {
      studio: brand.name ?? set.studioName,
      brand,
      currencies: op.currencies,
      games: (await Promise.all(all.filter((g) => g.status !== 'disabled' && (op.games[g.id]?.enabled ?? true)).map(async (g) => ((await p.gameVisible(op, g, String(c?.meta?.country ?? ''), a?.playerId ? String(a.playerId) : undefined)) ? g : null))))
        .filter((g): g is NonNullable<typeof g> => !!g)
        .map((g) => ({ ...g, studio: g.studio.replace(/^Slotzi\b/, set.studioName || brand.name), rtp: g.rtpVariants[p.gameCfg(op, g).rtpVariant], original: orig.has(g.id), maintenance: !!p.gameCfg(op, g).maintenance })),
    };
  },
  /** public: the lobby's and the back office's look, before anyone signs in */
  brand: (p) => p.brand(HOUSE),
  // booster packs: buy and open, see what you got, play it or sell it back
  packs: (p, a) => p.packShop(HOUSE, a.currency ?? 'USDT'),
  openPacks: (p, a) => p.openPacks(HOUSE, String(a.playerId), a.currency ?? 'USDT', String(a.packId), Number(a.qty ?? 1), { charge: true, demo: !!a.demo }),
  myPacks: (p, a) => p.packInventory(HOUSE, String(a.playerId)),
  redeemPack: (p, a) => p.redeemPack(HOUSE, String(a.playerId), String(a.openId)),
  sellPack: (p, a) => p.sellPack(HOUSE, String(a.playerId), String(a.openId)),
  rewards: (p, a) => p.rewards(HOUSE, String(a.playerId), a.currency ?? 'USDT'),
  /** free spins given to this player and not yet played (Rewards lists them, with Play) */
  freeSpins: (p, a) => p.myFreeSpins(HOUSE, String(a.playerId)),
  claim: (p, a) => p.claimReward(HOUSE, String(a.playerId), a.currency ?? 'USDT', String(a.rewardId)),
  vip: (p, a) => p.vip(HOUSE, String(a.playerId), a.currency ?? 'USDT'),
  missions: (p, a) => p.missions(HOUSE, String(a.playerId), a.currency ?? 'USDT'),
  referrals: (p, a) => p.referrals(HOUSE, String(a.playerId), a.currency ?? 'USDT'),
  rainInfo: async (p, a) => p.rainInfo(HOUSE, a.playerId ? String(a.playerId) : undefined),
  raffle: async (p, a) => p.raffleInfo(HOUSE, a.playerId ? String(a.playerId) : undefined),
  checkIn: (p, a) => p.checkIn(HOUSE, String(a.playerId), a.currency ?? 'USDT', Number(a.since ?? 0)),
  raffleFree: (p, a) => p.raffleClaimFree(HOUSE, String(a.playerId)),
  raffleSeen: (p, a) => p.raffleSeen(HOUSE, String(a.playerId), Number(a.upTo ?? 0)),
  chatPost: (p, a) => p.chatPost(HOUSE, String(a.playerId), a.currency ?? 'USDT', String(a.text ?? ''), String(a.room ?? 'en')),
  chatShareBet: (p, a) => p.chatShareBet(HOUSE, String(a.playerId), String(a.id ?? ''), String(a.room ?? 'en')),
  chatShareWin: (p, a) => p.chatShareWin(HOUSE, String(a.playerId), String(a.id ?? ''), String(a.room ?? 'en')),
  chatShareLevel: (p, a) => p.chatShareLevel(HOUSE, String(a.playerId), String(a.room ?? 'en')),
  chatFeed: (p, a) => p.chatFeed(HOUSE, String(a.room ?? 'en'), Number(a.since ?? 0), String(a.viewer ?? ''), a.playerId ? String(a.playerId) : ''),
  chatOnline: (p) => p.chatOnline(HOUSE),
  chatReport: (p, a) => p.chatReport(HOUSE, String(a.playerId), String(a.about ?? ''), String(a.text ?? ''), String(a.why ?? '')),
  rainJoin: (p, a) => p.rainJoin(HOUSE, String(a.playerId), a.currency ?? 'USDT', String(a.id ?? '')),
  content: async (p) => p.content(),
  boosts: (p, a) => p.lobbyBoosts(HOUSE, a?.playerId ? String(a.playerId) : undefined, Number(a?.days ?? 1) || 1),
  siteStatus: async (p, a, c) => ({ ...(await p.siteStatus()), blocked: await p.assertOpen(c.meta).then(() => false, (e) => (e as PlatformError).code === 'FORBIDDEN'), termsVersion: (await p.settings()).site?.termsVersion ?? 1, needTerms: await (async () => { if (!a?.playerId) return false; const pl = await p.store.get('players', `${HOUSE}:${String(a.playerId)}`); return !!pl?.email && (pl.terms?.version ?? 0) < ((await p.settings()).site?.termsVersion ?? 1); })() }),
  acceptTerms: (p, a) => p.acceptTerms(HOUSE, String(a.playerId)),
  affClick: async (p, a) => p.affiliateClick(String(a.code ?? '')),
  seo: async (p) => p.seo(),
  rainClaim: (p, a) => p.rainClaim(HOUSE, String(a.playerId), a.currency ?? 'USDT', String(a.id ?? '')),
  chatSpend: (p, a) => p.chatSpend(HOUSE, String(a.playerId), a.currency ?? 'USDT', a.kind === 'tip' ? 'tip' : 'rain', Number(a.amountUsd), String(a.to ?? 'chat')),
  myBets: (p, a) => p.myBets(HOUSE, String(a.playerId), Number(a.limit ?? 100)),
  myRound: (p, a) => p.myRound(HOUSE, String(a.playerId), String(a.roundId ?? '')),
  myTransactions: (p, a) => p.myTransactions(HOUSE, String(a.playerId), Number(a.limit ?? 200)),
  // sign-up: each attempt is kept on the visitor (Insights → Visitors), failures with the reason
  register: async (p, a, c) => {
    const email = String(a.email ?? '');
    try {
      const r = await p.registerPlayer(HOUSE, { email, password: String(a.password ?? ''), affiliate: a.affiliate ? String(a.affiliate) : undefined, name: a.name ? String(a.name) : undefined, currency: a.currency ? String(a.currency) : undefined }, undefined, c.meta);
      await p.visitSignupTry(c.meta, true, email).catch(() => undefined);
      return r;
    } catch (e) {
      await p.visitSignupTry(c.meta, false, email, e instanceof Error ? e.message : 'failed').catch(() => undefined);
      throw e;
    }
  },
  login: (p, a, c) => p.loginPlayer(HOUSE, String(a.email ?? ''), String(a.password ?? ''), a.code ? String(a.code) : undefined, c.meta),
  passkeyLoginOptions: (p, _a, c) => p.passkeyLoginOptions(c.meta),
  passkeyLogin: (p, a, c) => p.passkeyLogin(HOUSE, a.response, c.meta),
  setName: (p, a) => p.setPlayerName(HOUSE, String(a.playerId), String(a.name ?? '')),
  // Sports (coming soon): the waitlist
  sportsInfo: (p, a) => p.sportsInfo(HOUSE, a.playerId ? String(a.playerId) : undefined),
  sportsNotify: (p, a) => p.sportsNotify(HOUSE, String(a.playerId)),
  // the sportsbook board and one game
  sportsBoard: (p, a) => p.sportsBoard({ hours: Number(a.hours) || undefined }),
  sportsEvent: (p, a) => p.sportsEvent(String(a.id ?? '')),
  // sports bets on the real wallet: sports test accounts only (the PIN-gated demo), signed in
  sportsAccess: (p, a) => (a.playerId ? p.sportsAccess(HOUSE, String(a.playerId)) : Promise.resolve({ real: false })),
  sportsPlace: (p, a) => p.sportsPlace(HOUSE, String(a.playerId), { currency: a.currency ? String(a.currency) : undefined, stake: Number(a.stake), accept: String(a.accept ?? ''), legs: Array.isArray(a.legs) ? (a.legs as { fid?: string; mid?: string; side?: string; price?: number; offer?: string }[]) : [] }),
  betStack: (p, a) => p.betStack(HOUSE, String(a.playerId), { stars: Array.isArray(a.stars) ? (a.stars as string[]) : [], seen: Array.isArray(a.seen) ? (a.seen as string[]) : [] }),
  betStackPass: (p, a) => p.betStackPass(HOUSE, String(a.playerId), String(a.id ?? '')),
  betStackDone: (p, a) => p.betStackDone(HOUSE, String(a.playerId)),
  betStackClaim: (p, a) => p.betStackClaim(HOUSE, String(a.playerId), String(a.id ?? '')),
  sportsOffer: (p, a) => p.sportsOffer(HOUSE, String(a.playerId), { fid: String(a.fid ?? ''), mid: String(a.mid ?? ''), side: String(a.side ?? ''), currency: a.currency ? String(a.currency) : undefined }),
  sportsOfferAccept: (p, a) => p.sportsOfferAccept(HOUSE, String(a.playerId), String(a.id ?? '')),
  sportsMyBets: (p, a) => p.sportsMyBets(HOUSE, String(a.playerId)),
  sportsMyLimits: (p, a) => p.sportsMyLimits(HOUSE, String(a.playerId), a.currency ? String(a.currency) : 'USDT'),
  sportsSgp: (p, a) => p.sportsSgp({ legs: Array.isArray(a.legs) ? (a.legs as { fid?: string; mid?: string; side?: string }[]) : [] }),
  sportsCashout: (p, a) => p.sportsCashout(HOUSE, String(a.playerId), String(a.betId ?? ''), Number(a.value)),
  nameFree: async (p, a) => ({ free: await p.nameFree(HOUSE, String(a.name ?? ''), `${HOUSE}:${a.playerId}`) }),
  security: (p, a, c) => p.securityInfo(`${HOUSE}:${a.playerId}`, c.token),
  securityAlertsSeen: (p, a) => p.securityAlertsSeen(`${HOUSE}:${a.playerId}`),
  revokeSession: (p, a) => p.revokeSession(`${HOUSE}:${a.playerId}`, String(a.sessionId ?? '')),
  signOutOthers: (p, a, c) => p.signOutOthers(`${HOUSE}:${a.playerId}`, c.token, { password: a.password, code: a.code }, c.meta),
  resetPassword: (p, a, c) => p.resetPassword(HOUSE, String(a.token ?? ''), String(a.next ?? ''), c.meta),
  requestPasswordReset: (p, a, c) => p.requestPasswordReset(HOUSE, String(a.email ?? ''), c.meta),
  resetWithCode: (p, a, c) => p.resetWithCode(HOUSE, String(a.email ?? ''), String(a.code ?? ''), String(a.next ?? ''), c.meta),
  changePassword: (p, a, c) => p.changePassword(`${HOUSE}:${a.playerId}`, c.token, { password: a.password, code: a.code, next: a.next }, c.meta),
  passkeyOptions: (p, a, c) => p.passkeyOptions(`${HOUSE}:${a.playerId}`, { password: a.password, code: a.code }, c.meta),
  passkeyAdd: (p, a, c) => p.passkeyAdd(`${HOUSE}:${a.playerId}`, a.response, String(a.name ?? ''), c.meta),
  passkeyRemove: (p, a) => p.passkeyRemove(`${HOUSE}:${a.playerId}`, String(a.id ?? ''), { password: a.password, code: a.code }),
  /** sign out everywhere: every session key for this account stops working */
  logout: (p, a, c) => p.logoutSession(`${HOUSE}:${a.playerId}`, c.token),
  tfa: (p, a) => p.playerTfa(`${HOUSE}:${a.playerId}`, a.action === 'confirm' ? 'confirm' : a.action === 'off' ? 'off' : 'begin', String(a.code ?? ''), a.password === undefined ? undefined : String(a.password)),
  finishSignup: (p, a) => p.finishSignup(HOUSE, String(a.playerId), String(a.username ?? ''), String(a.code ?? '')),
  resendCode: (p, a) => p.resendCode(HOUSE, String(a.playerId)),
  account: (p, a) => p.account(HOUSE, String(a.playerId)),
  welcomeOffer: (p, a) => p.welcomeOffer(HOUSE, a.playerId ? String(a.playerId) : undefined),
  testDeposit: (p, a) => p.testDeposit(HOUSE, String(a.playerId), a.currency ?? 'USDT', Number(a.amountUsd)),
  /** a deposit that waits for the network's confirmations (crypto) or the bank's approval (card) before it lands */
  deposit: (p, a) => p.startDeposit(HOUSE, String(a.playerId), a.currency ?? 'USDT', { amountUsd: Number(a.amountUsd), method: a.method ? String(a.method) : undefined, coin: a.coin ? String(a.coin) : undefined, network: a.network ? String(a.network) : undefined }),
  payments: (p, a) => p.myPayments(HOUSE, String(a.playerId)),
  myCashRequest: (p, a) => p.myCashRequest(HOUSE, String(a.playerId)),
  requestCash: (p, a) => p.requestCash(HOUSE, String(a.playerId)),
  withdraw: (p, a) => p.requestWithdrawal(HOUSE, String(a.playerId), a.currency ?? 'USDT', { amountUsd: Number(a.amountUsd), coin: a.coin ? String(a.coin) : undefined, network: a.network ? String(a.network) : undefined, address: String(a.address ?? ''), code: a.code ? String(a.code) : undefined }),
  cancelWithdrawal: (p, a) => p.cancelWithdrawal(HOUSE, String(a.playerId), String(a.id ?? '')),
  /** the page's own behaviour: page views and clicks, for the CRM */
  track: (p, a) => (a.playerId ? p.trackClient(HOUSE, String(a.playerId), String(a.type ?? ''), a.data) : Promise.resolve({ ok: false })),
  /** the page's heartbeat while it's open: where the player is, for the back office's 'on the site now' */
  ping: (p, a, c) => (a.playerId ? p.ping(HOUSE, String(a.playerId), a.data, c.meta) : Promise.resolve({ ok: false })),
  land: (p, a, c) => p.land(c.meta, a.data),
  myPhone: (p, a) => p.myPhone(HOUSE, String(a.playerId)),
  mySurvey: (p, a) => p.mySurvey(HOUSE, String(a.playerId)),
  myMailPrefs: (p, a) => p.myMailPrefs(HOUSE, String(a.playerId)),
  setMailPrefs: (p, a) => p.setMailPrefs(HOUSE, String(a.playerId), (a.prefs ?? {}) as Record<string, unknown>),
  laterSurvey: (p, a) => p.laterSurvey(HOUSE, String(a.playerId), String(a.id ?? '')),
  answerSurvey: (p, a) => p.answerSurvey(HOUSE, String(a.playerId), String(a.id ?? ''), (a.answers ?? {}) as Record<string, unknown>),
  setMyPhone: (p, a) => p.setMyPhone(HOUSE, String(a.playerId), String(a.dial ?? ''), String(a.number ?? '')),
  verifyMyPhone: (p, a) => p.verifyMyPhone(HOUSE, String(a.playerId), String(a.code ?? '')),
  resendPhoneCode: (p, a) => p.resendPhoneCode(HOUSE, String(a.playerId)),
  setMySmsTfa: (p, a) => p.setMySmsTfa(HOUSE, String(a.playerId), a.on !== false, a.code ? String(a.code) : undefined),
  myLimits: (p, a) => p.rgStatus(`${HOUSE}:${String(a.playerId)}`),
  setMyLimits: (p, a) => p.setMyLimits(HOUSE, String(a.playerId), a.limits),
  // the partner area (affiliates): its own sign-in, carried as affToken
  affLogin: (p, a, c) => p.affLogin(String(a.email ?? ''), String(a.password ?? ''), c.meta),
  affAcceptInvite: (p, a) => p.affAcceptInvite(String(a.token ?? ''), String(a.password ?? '')),
  affRequestReset: (p, a, c) => p.affRequestReset(String(a.email ?? ''), c.meta),
  affResetWithCode: (p, a, c) => p.affResetWithCode(String(a.email ?? ''), String(a.code ?? ''), String(a.next ?? ''), c.meta),
  affPortal: (p, a) => p.affPortal(a.affToken, Number(a.days ?? 30)),
  affUpdate: (p, a) => p.affUpdate(a.affToken, (a.patch ?? {}) as never),
  visitStep: (p, a, c) => p.visitStep(c.meta, a.step),
  visitPage: (p, a, c) => p.visitPage(c.meta, a.data),
  inbox: (p, a) => (a.playerId ? p.inbox(HOUSE, String(a.playerId), Number(a.since) || 0) : Promise.resolve({ rows: [] })),
  chatRain: (p, a) => p.chatRain(HOUSE, String(a.playerId), String(a.room ?? 'en'), Number(a.amountUsd ?? 0), Number(a.seats ?? 10)),
  sendTip: (p, a) => p.sendTip(HOUSE, String(a.playerId), String(a.to ?? ''), Number(a.amountUsd ?? 0)),
  inviteInfo: (p, a) => p.inviteInfo(String(a.token ?? '')),
  redeemCode: (p, a) => p.redeemCode(HOUSE, String(a.playerId), String(a.code ?? '')),
  findPlayers: (p, a) => p.findPlayers(HOUSE, String(a.playerId), String(a.q ?? '')),
  myBreak: (p, a) => p.myBreak(HOUSE, String(a.playerId)),
  takeBreak: (p, a, c) => p.takeBreak(HOUSE, String(a.playerId), Number(a.days ?? 0), a.until ? Number(a.until) : undefined, c.meta),
  breakUnlockCode: (p, a) => p.breakUnlockCode(HOUSE, String(a.playerId)),
  breakUnlock: (p, a, c) => p.breakUnlock(HOUSE, String(a.playerId), String(a.code ?? ''), c.meta),
  feedbackSurvey: (p, a) => p.feedbackSurvey(HOUSE, String(a.playerId)),
  referralInvite: (p, a) => p.referralInvite(HOUSE, String(a.playerId), a.currency ?? 'USDT', String(a.email ?? '')),
  useReferral: (p, a) => p.applyReferral(HOUSE, String(a.playerId), a.currency ?? 'USDT', String(a.code ?? '')),
  claimMission: (p, a) => p.claimMission(HOUSE, String(a.playerId), a.currency ?? 'USDT', Number(a.day)),
  playing: (p) => p.playing(),
  gameRanks: (p) => p.gameRanks(),
  feed: (p, a) => p.feed(HOUSE, String(a.playerId), a.kind === 'high' ? 'high' : a.kind === 'mine' ? 'mine' : 'all', a.limit ? Number(a.limit) : 10),
  race: (p, a) => p.race(HOUSE, String(a.playerId), a.currency ?? 'USDT', a.rows ? Number(a.rows) : 10),
  gameStats: (p, a) => p.gameStats(HOUSE, String(a.playerId), String(a.gameId)),
  tournaments: (p, a) => p.tournaments(HOUSE, String(a.playerId), a.currency ?? 'USDT', a.gameId ? String(a.gameId) : undefined),
  tournament: (p, a) => p.tournament(HOUSE, String(a.playerId), a.currency ?? 'USDT', String(a.id)),
  tournamentJoin: (p, a) => p.tournamentJoin(HOUSE, String(a.playerId), a.currency ?? 'USDT', String(a.id)),
  tournamentRebuy: (p, a) => p.tournamentRebuy(HOUSE, String(a.playerId), a.currency ?? 'USDT', String(a.id)),
  tournamentLaunch: (p, a) => p.tournamentLaunch(HOUSE, String(a.playerId), a.currency ?? 'USDT', String(a.id), String(a.gameId), a.lobbyUrl),
  launch: (p, a, c) => p.createSession({ client: { ...c.meta, tz: a.tz ? String(a.tz) : undefined, lang: a.lang ? String(a.lang) : undefined, screen: a.screen ? String(a.screen) : undefined }, operatorId: HOUSE, playerId: String(a.playerId), gameId: a.gameId, currency: a.currency ?? 'USDT', mode: a.mode === 'fun' ? 'fun' : 'real', lobbyUrl: a.lobbyUrl, freeRoundId: a.freeRoundId ? String(a.freeRoundId) : undefined }),
  async balance(p, a) {
    try {
      return { balance: await p.playerBalance(`${HOUSE}:${a.playerId}`, a.currency) };
    } catch (e) {
      if (e instanceof PlatformError && e.code === 'NOT_FOUND') {
        const op = await p.operator(HOUSE);
        return { balance: op.funBalance };
      }
      throw e;
    }
  },
  async wins(p) {
    const set = await p.settings();
    const games = new Map((await p.games()).map((g) => [g.id, g.name]));
    const rounds = await p.rounds({ where: { status: 'closed', playMode: 'real' } as Partial<Round>, limit: 300 });
    const top = rounds.filter((r) => r.payoutX >= Math.min(10, set.bigWinX)).slice(0, 20);
    const out = [];
    for (const r of top) out.push({ id: r.id, game: games.get(r.gameId) ?? r.gameId, gameId: r.gameId, player: await p.shownName(r.playerId), payoutX: r.payoutX, win: r.win, currency: r.currency, at: r.createdAt });
    return out;
  },
};

const A = (perm: Permission, fn: Handler): Handler & { perm: Permission } => Object.assign(fn, { perm });

const admin: Record<string, Handler & { perm?: Permission }> = {
  me: async (_p, _a, ctx) => ctx.user,
  updateMyLogin: async (p, a, c) => p.updateMyLogin(c.user!.id, c.token, { current: a.current as string, email: a.email as string, password: a.password as string, code: a.code as string }),
  passkeys: async (p, _a, c) => p.adminPasskeys(c.user!.id),
  passkeyOptions: async (p, _a, c) => p.adminPasskeyOptions(c.user!.id, c.meta),
  passkeyAdd: async (p, a, c) => p.adminPasskeyAdd(c.user!.id, a.response, String(a.name ?? ''), c.meta),
  passkeyRemove: async (p, a, c) => p.adminPasskeyRemove(c.user!.id, String(a.id ?? '')),
  logout: async (p, _a, ctx) => p.logout(ctx.token!),

  dashboard: A('read', async (p, a) => {
    const to = a.to ?? dayOf(Date.now());
    const from = a.from ?? dayOf(Date.now() - 29 * 86_400_000);
    const prevSpan = Date.parse(to) - Date.parse(from) + 86_400_000;
    const [summary, prev, games, operators, recent, settings] = await Promise.all([
      p.summary({ from, to, operatorId: a.operatorId, gameId: a.gameId }),
      p.summary({ from: dayOf(Date.parse(from) - prevSpan), to: dayOf(Date.parse(from) - 86_400_000), operatorId: a.operatorId, gameId: a.gameId }),
      p.games(),
      p.operators(),
      p.rounds({ where: { playMode: 'real', ...(a.operatorId ? { operatorId: String(a.operatorId) } : {}), ...(a.gameId ? { gameId: String(a.gameId) } : {}) } as Partial<Round>, limit: 400 }),
      p.settings(),
    ]);
    const bigWins = recent.filter((r) => r.payoutX >= settings.bigWinX).slice(0, 12);
    // only rounds that are really stuck: a win the wallet hasn't taken yet, or a bet taken over 10 minutes ago and never
    // settled. A hand still being played (Blackjack, Craps, Chicken, Crash) is open on purpose and isn't a problem;
    // refunded and cancelled rounds are finished.
    const stuckAt = Date.now() - 10 * 60_000;
    const issues = recent.filter((r) => r.error === 'WIN_PENDING' || (r.status === 'debited' && r.createdAt < stuckAt)).slice(0, 12);
    return { summary, previous: prev.totals, games, operators: operators.map(maskOp), recent: recent.slice(0, 25), bigWins, issues, settings };
  }),
  gameRanks: A('read', (p) => p.gameRanks()),
  smsStatus: A('read', async (p) => p.smsStatus()),
  liveNow: A('read', (p, a) => p.liveNow({ filter: a.filter ? String(a.filter) : undefined, q: a.q ? String(a.q) : undefined, sort: a.sort ? String(a.sort) : undefined, offset: Number(a.offset ?? 0), limit: Number(a.limit ?? 50) })),
  liveMoney: A('read', (p) => p.liveMoney()),
  summary: A('read', (p, a) => p.summary(a as never)),
  dailyRows: A('read', (p, a) => p.dailyRows(a as never)),
  siteHealth: A('read', (p, a) => p.siteHealth(Number(a.hours) || 24)),
  retention: A('read', (p, a) => p.retention({ weeks: a.weeks, operatorId: a.operatorId || undefined })),
  deposits: A('read', (p, a) => p.depositsList({ status: a.status || undefined, from: a.fromTs, to: a.toTs, playerId: a.playerId || undefined, offset: a.offset, limit: a.limit })),

  games: A('read', async (p) => {
    const name = (await p.brand()).name;
    return (await p.games()).map((g) => ({ ...g, studio: g.studio.replace(/^Slotzi\b/, name) }));
  }),
  updateGame: A('games:write', (p, a, c) => p.updateGame(a.id, a.patch, c.user!.email)),

  operators: A('read', async (p) => (await p.operators()).map(maskOp)),
  operator: A('read', async (p, a, c) => {
    const op = await p.operator(a.id);
    return can(c.user!.role, 'operators:write') ? op : maskOp(op);
  }),
  createOperator: A('operators:write', (p, a, c) => p.createOperator(a.input, c.user!.email)),
  updateOperator: A('operators:write', async (p, a, c) => maskOp(await p.updateOperator(a.id, a.patch, c.user!.email))),
  setOperatorGame: A('operators:write', async (p, a, c) => maskOp(await p.setOperatorGame(a.id, a.gameId, a.cfg, c.user!.email))),
  rotateSecret: A('operators:write', (p, a, c) => p.rotateSecret(a.id, c.user!.email)),
  walletCheck: A('operators:write', (p, a, c) => p.walletCheck(a.id, { playerId: String(a.playerId ?? ''), currency: String(a.currency ?? ''), walletUrl: a.walletUrl ? String(a.walletUrl) : undefined }, c.user!.email)),

  players: A('read', async (p, a) => {
    const where: Partial<Player> = {};
    if (a.operatorId) where.operatorId = a.operatorId;
    // deleted players are gone from the back office (their money records stay, without a name)
    let rows = (await p.store.list('players', { where, desc: true })).filter((x) => !x.deletedAt);
    // accounts only: people who registered (or test accounts), not signed-out visitors trying games
    if (a.accountsOnly) rows = rows.filter((x) => !!x.email);
    if (a.q) {
      const q = String(a.q).toLowerCase();
      const q2 = q.trim().replace(/^@/, '');
      // id, email or username (and #tag): whatever the player gives support
      rows = rows.filter((x) => x.id.toLowerCase().includes(q2) || (x.externalId ?? '').toLowerCase().includes(q2) || (x.email ?? '').toLowerCase().includes(q2) || (x.name ?? '').toLowerCase().includes(q2) || (x.tags ?? []).includes(q2.replace(/^#/, '')));
    }
    return { total: rows.length, rows: rows.slice(a.offset ?? 0, (a.offset ?? 0) + (a.limit ?? 50)).map(safePlayer) };
  }),
  /** the Players page: views (recent, newest, oldest, valuable, winning, struggling, churning) with each account's totals */
  playersBoard: A('read', async (p, a) => {
    const r = await p.playersBoard({ operatorId: a.operatorId ? String(a.operatorId) : undefined, accountsOnly: !!a.accountsOnly, q: a.q ? String(a.q) : undefined, view: a.view ? String(a.view) : undefined, offset: Number(a.offset) || 0, limit: Number(a.limit) || 50 });
    return { ...r, rows: r.rows.map((x) => ({ ...safePlayer(x.player), stats: x.stats })) };
  }),
  player: A('read', async (p, a) => {
    const player = await p.player(a.id);
    const rounds = await p.rounds({ where: { playerId: a.id } as Partial<Round>, limit: 500 });
    const real = rounds.filter((r) => r.playMode === 'real' && r.status === 'closed');
    let balance: number | null = null;
    try {
      balance = await p.playerBalance(a.id);
    } catch {
      balance = null;
    }
    const stake = real.reduce((s, r) => s + r.stake, 0);
    const win = real.reduce((s, r) => s + r.win, 0);
    const op = await p.operator(player.operatorId);
    return { player: safePlayer(player), walletMode: op.walletMode, balance, stats: { rounds: real.length, stake, win, net: win - stake, best: real.reduce((m, r) => Math.max(m, r.payoutX), 0) }, rounds: rounds.slice(0, 100) };
  }),
  setPlayerTest: A('players:write', (p, a, c) => p.setPlayerTest(String(a.id ?? ''), !!a.on, c.user!.email)),
  sportsStats: A('read', (p, a) => p.sportsStats({ days: Number(a.days) || undefined, tests: !!a.tests })),
  sportsTicker: A('read', (p, a) => p.sportsTicker({ since: Number(a.since) || 0, limit: Number(a.limit) || undefined, minUsd: Number(a.minUsd) || 0, flagged: !!a.flagged, sport: a.sport ? String(a.sport) : undefined, player: a.player ? String(a.player).slice(0, 60) : undefined })),
  setSportsTest: A('players:write', (p, a, c) => p.setSportsTest(String(a.id ?? ''), !!a.on, c.user!.email)),
  setSportsLimits: A('players:write', (p, a, c) => p.setSportsLimits(String(a.id ?? ''), (a.limits ?? null) as Record<string, unknown> | null, c.user!.email)),
  sportsLimitedPlayers: A('read', (p) => p.sportsLimitedPlayers()),
  sportsPlayerLimits: A('read', async (p, a) => p.sportsLimitsOf(await p.player(String(a.id ?? '')))),
  createTestPlayer: A('players:write', async (p, a, c) => {
    const r = await p.registerPlayer(String(a.operatorId ?? HOUSE), { email: String(a.email ?? ''), password: String(a.password ?? ''), name: a.name ? String(a.name) : undefined, currency: a.currency ? String(a.currency) : undefined, test: true }, c.user!.email);
    const id = `${String(a.operatorId ?? HOUSE)}:${r.playerId}`;
    const amount = Math.round(Number(a.balance ?? 0));
    if (amount > 0) await p.adjustBalance(id, String(a.currency ?? 'USDT'), amount, 'test account opening balance', c.user!.email);
    return { id, ...r };
  }),
  setPlayerBlocked: A('players:write', (p, a, c) => p.setPlayerBlocked(a.id, !!a.blocked, c.user!.email, String(a.reason ?? ''), a.kind === 'closed' || a.kind === 'excluded' ? a.kind : 'suspended', a.until ? Number(a.until) : undefined)),
  securityOverview: A('settings:write', (p, _a, c) => p.securityOverview(c.token, c.meta)),
  revokeStaffSession: A('settings:write', (p, a, c) => p.revokeStaffSession(String(a.key ?? ''), c.token, c.user!.email)),
  unblockIp: A('settings:write', (p, a, c) => p.unblockIp(String(a.key ?? ''), c.user!.email)),
  updateSecurity: A('settings:write', (p, a, c) => p.updateSecurity({ staffIps: Array.isArray(a.staffIps) ? a.staffIps : undefined, idleMin: a.idleMin }, c.user!.email, c.meta)),
  withdrawals: A('read', (p, a) => p.withdrawalsList({ status: a.status ? String(a.status) : undefined, offset: Number(a.offset ?? 0), limit: Number(a.limit ?? 50) })),
  approveWithdrawal: A('wallet:adjust', (p, a, c) => p.approveWithdrawal(String(a.id ?? ''), c.user!.email)),
  rejectWithdrawal: A('wallet:adjust', (p, a, c) => p.rejectWithdrawal(String(a.id ?? ''), String(a.reason ?? ''), c.user!.email)),
  moneyRules: A('settings:write', (p, a, c) => p.updateMoneyRules((a.patch ?? {}) as Record<string, number>, c.user!.email)),
  liability: A('read', (p) => p.liability()),
  profitLoss: A('read', (p, a) => p.profitLoss(Number(a.fromTs), Number(a.toTs))),
  siteSettings: A('read', async (p) => ({ site: (await p.settings()).site ?? {}, status: await p.siteStatus() })),
  updateSite: A('settings:write', (p, a, c) => p.updateSite((a.patch ?? {}) as never, c.user!.email)),
  tourTemplates: A('read', async (p) => ({ tours: (await p.settings()).tours ?? null, defaults: DEFAULT_TOURS })),
  saveTours: A('marketing:write', (p, a, c) => p.saveTours((a.tours ?? []) as never, c.user!.email)),
  alerts: A('read', (p, a) => p.alerts({ area: a.area ? String(a.area) : undefined, level: a.level ? String(a.level) : undefined, offset: Number(a.offset ?? 0), limit: Number(a.limit ?? 50) })),
  alertDoneRule: A('players:write', (p, a, c) => p.alertDoneRule(String(a.rule ?? ''), c.user!.email)),
  alertChannels: A('settings:write', (p) => p.alertChannels()),
  saveAlertChannel: A('settings:write', (p, a, c) => p.saveAlertChannel((a.channel ?? {}) as never, c.user!.email)),
  deleteAlertChannel: A('settings:write', (p, a, c) => p.deleteAlertChannel(String(a.id ?? ''), c.user!.email)),
  testAlertChannel: A('settings:write', (p, a, c) => p.testAlertChannel(String(a.id ?? ''), c.user!.email)),
  exportPlayer: A('players:write', (p, a, c) => p.exportPlayer(String(a.id ?? ''), c.user!.email)),
  erasePlayer: A('admins:write', (p, a, c) => p.erasePlayer(String(a.id ?? ''), String(a.reason ?? ''), c.user!.email)),
  deletePlayer: A('admins:write', (p, a, c) => p.deletePlayer(String(a.id ?? ''), String(a.reason ?? ''), c.user!.email, { takeBackTest: a.takeBackTest === true })),
  alertDone: A('players:write', (p, a, c) => p.alertDone(String(a.key ?? ''), c.user!.email, String(a.note ?? ''))),
  alertRules: A('settings:write', (p, a, c) => p.updateAlertRules((a.patch ?? {}) as never, c.user!.email)),
  dailySummary: A('read', (p, a) => p.dailySummary(a.day ? String(a.day) : undefined)),
  updateSummary: A('settings:write', (p, a, c) => p.updateSummary((a.patch ?? {}) as never, c.user!.email)),
  affiliates: A('read', (p) => p.affiliates()),
  saveAffiliate: A('marketing:write', (p, a, c) => p.saveAffiliate((a.affiliate ?? {}) as never, c.user!.email)),
  affiliateInvite: A('marketing:write', (p, a, c) => p.affiliateInvite(String(a.code ?? ''), c.user!.email)),
  affiliateReport: A('read', (p, a) => p.affiliateReport(Number(a.fromTs), Number(a.toTs))),
  riskOverview: A('read', (p, a) => p.riskOverview({ bigWinUsd: a.bigWinUsd ? Number(a.bigWinUsd) : undefined, days: a.days ? Number(a.days) : undefined })),
  playerResetLink: A('players:write', (p, a, c) => p.playerResetLink(String(a.id), c.user!.email)),
  /** Player 360: the whole account on one page */
  player360: A('read', async (p, a) => {
    const id = String(a.id);
    const d = await p.player360(id);
    const [profile, events] = await Promise.all([p.profile(id), p.events({ playerId: id, limit: 200 })]);
    return { ...d, player: safePlayer(d.player), profile, events };
  }),
  setPlayerKyc: A('players:write', (p, a, c) => p.setPlayerKyc(String(a.id), a.status === 'required' ? 'required' : a.status === 'verified' ? 'verified' : 'none', c.user!.email, String(a.note ?? ''))),
  rebuildProfile: A('players:write', (p, a, c) => p.rebuildProfile(String(a.id), c.user!.email)),
  /** the CRM event stream: everyone's, by kind or group, newest first; and how many of each in the last day */
  events: A('read', async (p, a) => {
    const rows = await p.events({ playerId: a.playerId ? String(a.playerId) : undefined, type: a.type ? String(a.type) : undefined, group: a.group ? String(a.group) : undefined, before: a.before ? Number(a.before) : undefined, limit: Number(a.limit ?? 100) });
    const names = new Map((await p.store.list('players', { where: { operatorId: HOUSE } as Partial<Player> })).map((x) => [x.id, x.name ?? x.externalId]));
    return { rows: rows.map((e) => ({ ...e, name: names.get(e.playerId) ?? e.playerId.split(':').slice(1).join(':') })), types: EVENT_TYPES };
  }),
  eventCounts: A('read', (p, a) => p.eventCounts(Number(a.hours ?? 24))),
  addPlayerNote: A('players:write', (p, a, c) => p.addPlayerNote(String(a.id), String(a.text ?? ''), c.user!.email)),
  sendMessage: A('players:write', (p, a, c) => p.sendMessage(String(a.id), { title: a.title, body: a.body, link: a.link, channels: a.channels }, c.user!.email)),
  playerMessages: A('read', (p, a) => p.playerMessages(String(a.id))),
  /** everything a player did, newest first, with filters (Player 360 → Timeline) */
  playerTimeline: A('read', (p, a) =>
    p.playerTimeline(String(a.id), { group: a.group ? String(a.group) : undefined, q: a.q ? String(a.q).slice(0, 80) : undefined, before: Number(a.before) || undefined, from: Number(a.from) || undefined, rounds: a.rounds === true, limit: Number(a.limit) || undefined }),
  ),
  chatMute: A('players:write', (p, a, c) => p.chatMutePlayer(String(a.id), Number(a.minutes ?? 0), String(a.reason ?? ''), c.user!.email)),
  endBreak: A('players:write', (p, a, c) => p.endBreak(String(a.id ?? ''), String(a.reason ?? ''), c.user!.email)),
  setVipLevel: A('players:write', (p, a, c) => p.setVipLevel(String(a.id ?? ''), Number(a.level ?? 0), String(a.reason ?? ''), c.user!.email, a.keep as { wagerUsd?: number; days?: number; fallback?: number } | undefined)),
  vipKeepStatus: A('read', (p, a) => p.vipKeepStatus(String(a.id ?? ''))),
  segments: A('read', (p) => p.segmentsWithCounts()),
  missionMonth: A('read', (p, a) => p.missionMonth(a.month ? String(a.month) : undefined)),
  saveMissionDate: A('marketing:write', (p, a, c) => p.saveMissionDate(a as never, c.user!.email)),
  saveMissionScale: A('marketing:write', (p, a, c) => p.saveMissionScale((a.scale ?? {}) as never, c.user!.email)),
  // Games → Launches: new games and how players were told
  launches: A('read', (p) => p.launchesView()),
  featuresView: A('read', (p) => p.featuresView()),
  announceFeature: A('marketing:write', (p, a, c) => p.announceFeature(String(a.id ?? ''), c.user!.email, { email: a.email === true })),
  announceLaunch: A('marketing:write', (p, a, c) => p.announceLaunch(String(a.gameId ?? ''), c.user!.email, { email: a.email === true })),
  saveLaunchPrefs: A('marketing:write', (p, a, c) => p.saveLaunchPrefs({ notify: typeof a.notify === 'boolean' ? a.notify : undefined, email: typeof a.email === 'boolean' ? a.email : undefined }, c.user!.email)),
  levelBoosts: A('read', (p) => p.levelBoosts()),
  gameSds: A('read', async (p) => Object.fromEntries(((await p.store.list('games', { limit: 1000 })) as { id: string }[]).map((g) => [g.id, p.gameSd(g.id)]))),
  boostReport: A('read', (p, a) => p.boostReport(String(a.id ?? ''), a.startsAt === undefined ? undefined : Number(a.startsAt))),
  // Marketing → Traffic: tracked links, spend and where players came from; Refer-A-Friend; email results
  trafficReport: A('read', (p, a) => p.trafficReport({ days: Number(a.days) || 30 })),
  saveLink: A('marketing:write', (p, a, c) => p.saveLink((a.link ?? {}) as never, c.user!.email)),
  archiveLink: A('marketing:write', (p, a, c) => p.archiveLink(String(a.id ?? ''), a.archived === true, c.user!.email)),
  addSpend: A('marketing:write', (p, a, c) => p.addSpend((a.spend ?? {}) as never, c.user!.email)),
  deleteSpend: A('marketing:write', (p, a, c) => p.deleteSpend(String(a.id ?? ''), c.user!.email)),
  referralReport: A('read', (p) => p.referralReport()),
  sportsWaitlist: A('read', (p) => p.sportsWaitlist()),
  sportsFeed: A('read', (p) => p.sportsFeed()),
  sportsRules: A('read', (p) => p.sportsRules()),
  setSportsRules: A('settings:write', (p, a, c) => p.setSportsRules((a.patch ?? {}) as Record<string, unknown>, c.user!.email)),
  sportsFeedTest: A('read', (p, a) => p.sportsFeedTest({ sport: a.sport ? String(a.sport) : undefined, league: a.league ? String(a.league) : undefined })),
  visitorsList: A('read', (p, a) => p.visitorsList({ days: Number(a.days) || 7, show: a.show ? String(a.show) : undefined, q: a.q ? String(a.q) : undefined })),
  emailResults: A('read', (p, a) => p.emailResults({ days: Number(a.days) || 30, template: a.template ? String(a.template) : undefined })),
  saveLevelBoost: A('marketing:write', (p, a, c) => p.saveLevelBoost((a.boost ?? {}) as never, c.user!.email)),
  deleteLevelBoost: A('marketing:write', (p, a, c) => p.deleteLevelBoost(String(a.id ?? ''), c.user!.email)),
  deepDive: A('read', (p, a) => p.deepDive(String(a.metric ?? ''), Number(a.days ?? 30))),
  audience: A('read', (p, a) => p.audience(Number(a.days ?? 30))),
  breakdown: A('read', (p, a) => p.breakdown(Number(a.days ?? 30), String(a.by ?? 'vip'))),
  cxReport: A('read', (p, a) => p.cxReport(Number(a.days ?? 30))),
  surveys: A('read', (p) => p.surveys()),
  saveSurvey: A('marketing:write', (p, a, c) => p.saveSurvey((a.survey ?? {}) as never, c.user!.email)),
  surveyStatus: A('marketing:write', (p, a, c) => p.setSurveyStatus(String(a.id ?? ''), String(a.status ?? ''), c.user!.email, can(c.user!.role, 'wallet:adjust'))),
  deleteSurvey: A('marketing:write', (p, a, c) => p.deleteSurvey(String(a.id ?? ''), c.user!.email)),
  surveyResults: A('read', (p, a) => p.surveyResults(String(a.id ?? ''))),
  seedSegments: A('marketing:write', (p, a, c) => p.seedSegments(c.user!.email)),
  churnReport: A('read', (p) => p.churnReport()),
  stageSegment: A('marketing:write', (p, a, c) => p.stageSegment(String(a.stage ?? ''), c.user!.email)),
  segmentPreview: A('read', (p, a) => p.segmentPreview({ match: a.match as string, rules: a.rules })),
  saveSegment: A('marketing:write', (p, a, c) => p.saveSegment((a.segment ?? {}) as never, c.user!.email)),
  deleteSegment: A('marketing:write', (p, a, c) => p.deleteSegment(String(a.id ?? ''), c.user!.email)),
  campaigns: A('read', (p) => p.campaigns()),
  promoCodes: A('read', async (p) => ({ codes: await p.promoCodes(), segments: (await p.segments()).map((x) => ({ id: x.id, name: x.name })) })),
  savePromoCode: A('marketing:write', (p, a, c) => p.savePromoCode((a.code ?? {}) as never, c.user!.email)),
  deletePromoCode: A('marketing:write', (p, a, c) => p.deletePromoCode(String(a.id ?? ''), c.user!.email)),
  saveCampaign: A('marketing:write', (p, a, c) => p.saveCampaign((a.campaign ?? {}) as never, c.user!.email)),
  campaignStatus: A('marketing:write', (p, a, c) => p.setCampaignStatus(String(a.id ?? ''), a.status === 'active' ? 'active' : a.status === 'ended' ? 'ended' : 'paused', c.user!.email)),
  emailTemplates: A('read', (p) => p.emailTemplates()),
  cashRequests: A('read', (p, a) => p.cashRequests({ status: a.status ? String(a.status) : undefined })),
  cashRequestCount: A('read', (p) => p.cashRequestCount()),
  chatDelete: A('players:write', (p, a, c) => p.chatDelete(String(a.id ?? ''), c.user!.email)),
  giveCash: A('wallet:adjust', (p, a, c) => p.giveCash(String(a.id ?? ''), Number(a.amountUsd), c.user!.email)),
  declineCash: A('wallet:adjust', (p, a, c) => p.declineCash(String(a.id ?? ''), String(a.reason ?? ''), c.user!.email)),
  saveCashRequestSettings: A('settings:write', (p, a, c) => p.saveCashRequestSettings((a.settings ?? {}) as never, c.user!.email)),
  emailPreview: A('read', (p, a) => p.emailPreview(String(a.id ?? ''), a.override, String(a.site ?? ''))),
  saveEmail: A('marketing:write', (p, a, c) => p.saveEmail(String(a.id ?? ''), a.override, c.user!.email)),
  testEmail: A('marketing:write', (p, a, c) => p.testEmail(String(a.id ?? ''), c.user!.email, a.override, c.user!.email)),
  sendCampaign: A('marketing:write', (p, a, c) => p.sendCampaign(String(a.id ?? ''), c.user!.email)),
  campaignResults: A('read', (p, a) => p.campaignResults(String(a.id ?? ''))),
  giftPlayer: A('marketing:write', (p, a, c) => p.giftPlayer(String(a.id ?? ''), (a.gift ?? {}) as never, c.user!.email)),
  playerLimits: A('read', (p, a) => p.rgStatus(String(a.id ?? ''))),
  setPlayerLimits: A('players:write', (p, a, c) => p.setStaffLimits(String(a.id ?? ''), a.limits, String(a.reason ?? ''), c.user!.email)),
  chatAllow: A('players:write', (p, a, c) => p.chatAllow(String(a.id ?? ''), !!a.always, c.user!.email)),
  chatSafety: A('read', (p, a) => p.chatSafety(Number(a.days ?? 7))),
  sharedDevices: A('read', (p) => p.sharedDevices()),
  clearSharedDevice: A('players:write', (p, a, c) => p.clearSharedDevice(Array.isArray(a.ids) ? a.ids.map(String) : [], c.user!.email)),
  setPlayerTags: A('players:write', (p, a, c) => p.setPlayerTags(String(a.id), Array.isArray(a.tags) ? a.tags : [], c.user!.email)),
  playerSupport: A('players:write', (p, a, c) => p.playerSupport(String(a.id), a.action === 'resetTfa' ? 'resetTfa' : a.action === 'signOut' ? 'signOut' : 'unlock', c.user!.email)),
  refundTx: A('wallet:adjust', (p, a, c) => p.refundTx(String(a.id), String(a.txId), String(a.reason ?? ''), c.user!.email)),
  adjustBalance: A('wallet:adjust', (p, a, c) => p.requestAdjust(a.id, a.currency, Math.round(a.amount), String(a.reason ?? ''), c.user!.email)),
  approvals: A('read', (p) => p.approvals()),
  decideApproval: A('wallet:adjust', (p, a, c) => p.decideApproval(String(a.id ?? ''), !!a.approve, c.user!.email)),

  rounds: A('read', async (p, a) => {
    // a player named the way support hears it: their id, username or email
    if (a.player && !a.playerId) {
      const k = String(a.player).trim().toLowerCase().replace(/^@/, '');
      const all = (await p.store.list('players', { limit: 200_000 })) as Player[];
      const hit = all.find((x) => x.id.toLowerCase() === k || x.externalId.toLowerCase() === k || (x.name ?? '').toLowerCase() === k || (x.email ?? '').toLowerCase() === k);
      if (!hit) return { total: 0, rows: [] };
      a.playerId = hit.id;
    }
    if (a.id) {
      try {
        return { total: 1, rows: [await p.round(a.id)] };
      } catch {
        return { total: 0, rows: [] };
      }
    }
    const where: Partial<Round> = {};
    for (const k of ['operatorId', 'gameId', 'playerId', 'status', 'playMode', 'mode'] as const) if (a[k]) (where as Args)[k] = a[k];
    const q: ListQuery<Round> = { where, from: a.fromTs, to: a.toTs };
    let rows = await p.rounds(q);
    if (a.minX) rows = rows.filter((r) => r.payoutX >= a.minX);
    // support lookups: part of a round id (as a player reads it out), and wins or losses only
    if (a.idLike) {
      const k = String(a.idLike).trim().toLowerCase().replace(/…$/, '');
      rows = rows.filter((r) => r.id.toLowerCase().includes(k));
    }
    if (a.result === 'win') rows = rows.filter((r) => r.win > 0);
    if (a.result === 'loss') rows = rows.filter((r) => r.status === 'closed' && !(r.win > 0));
    return { total: rows.length, rows: rows.slice(a.offset ?? 0, (a.offset ?? 0) + (a.limit ?? 50)) };
  }),
  round: A('read', async (p, a) => ({ round: await p.round(a.id), txs: await p.roundTxs(a.id) })),
  verifyRound: A('read', (p, a) => p.verify(a.id)),
  replayUrl: A('read', (p, a) => p.replaySession(a.id)),
  bonusReport: A('read', (p, a) => p.bonusReport(Number(a.from), Number(a.to ?? Date.now()))),
  // why NGR and GGR moved: both periods side by side, bonuses by type, games, who got the bonuses (Performance deep dives)
  revenueWhy: A('read', (p, a) => p.revenueWhy(Number(a.days ?? 30))),
  biReport: A('read', (p, a) => p.biReport(Number(a.days ?? 30), !!a.live)),
  roundRecord: A('read', (p, a) => p.roundRecord(String(a.id))),
  roundContext: A('read', (p, a) => p.roundContext(String(a.id))),
  retryPending: A('wallet:adjust', (p) => p.retryPending()),

  audit: A('read', async (p, a) => {
    const where: Partial<AuditEntry> = {};
    if (a.actor) where.actor = a.actor;
    if (a.action) where.action = a.action;
    const rows = await p.store.list('audit', { where, limit: a.limit ?? 200 });
    return rows;
  }),

  admins: A('read', (p) => p.admins()),
  createAdmin: A('admins:write', (p, a, c) => p.createAdmin(a.input as { email: string; name: string; role: Role; password: string }, c.user!.email)),
  updateAdmin: A('admins:write', (p, a, c) => p.updateAdmin(a.id, a.patch, c.user!.email)),
  removeAdmin: A('admins:write', (p, a, c) => p.removeAdmin(String(a.id ?? ''), { id: c.user!.id, email: c.user!.email })),

  // RGS operations: health, interrupted rounds, payments, reconciliation, chains, free spins
  rgsHealth: A('read', (p) => p.rgsHealth()),
  packs: A('read', (p) => p.packReport()),
  packOpens: A('read', (p, a) => p.packOpensList(Math.min(1000, a.limit ?? 200))),
  updatePack: A('games:write', (p, a, c) => p.updatePack(String(a.id), a.patch, c.user!.email)),
  runJob: A('rgs:write', (p, a, c) => p.runJob(String(a.name) as JobName, c.user!.email)),
  unfinishedRounds: A('read', (p, a) => p.unfinishedRounds(Math.min(500, a.limit ?? 200))),
  resolveRound: A('rgs:write', (p, a, c) => {
    if (a.action !== 'complete' && a.action !== 'void') throw new PlatformError('BAD_REQUEST', 'action: complete or void');
    if (!String(a.reason ?? '').trim()) throw new PlatformError('BAD_REQUEST', 'give a reason');
    return p.resolveRound(String(a.id), a.action, c.user!.email, String(a.reason));
  }),
  pendingTxs: A('read', async (p) => p.store.list('txs', { where: { status: 'pending' } as never, limit: 500, desc: false })),
  ledger: A('read', (p, a) => p.ledger(a)),
  verifyChain: A('read', (p, a) => p.verifyChain(a.chain === 'audit' ? 'audit' : 'ledger')),
  recons: A('read', (p, a) => p.recons(a)),
  recon: A('read', (p, a) => p.recon(String(a.id))),
  reconTxs: A('read', (p, a) => p.operatorTxs(String(a.operatorId), String(a.day), Number(a.offset ?? 0), 2000)),
  runRecon: A('rgs:write', (p, a, c) => p.reconcile(String(a.operatorId), String(a.day), c.user!.email)),
  importRecon: A('rgs:write', (p, a, c) => p.reconcileImport(String(a.operatorId), String(a.day), a.rows, c.user!.email)),
  freeRounds: A('read', (p, a) => p.freeRoundGrants(a)),
  freeRoundCampaigns: A('read', (p, a) => p.freeRoundCampaigns(a.operatorId)),
  grantFreeRounds: A('rgs:write', (p, a, c) => p.grantFreeRounds(String(a.operatorId), a.input, c.user!.email)),
  cancelFreeRounds: A('rgs:write', (p, a, c) => p.cancelFreeRounds(String(a.id), c.user!.email)),
  rains: A('read', (p, a) => p.rainList(Number(a.limit ?? 100))),
  raffles: A('read', (p, a) => p.raffleList(Number(a.limit ?? 30))),
  raffleNow: A('read', (p) => p.raffleNow(HOUSE)),
  raffleTestDraw: A('settings:write', (p, a, c) => p.raffleTestDraw(Number(a.minutes ?? 0), c.user!.email)),
  rainNow: A('read', (p) => p.rainInfo(HOUSE)),
  startRain: A('marketing:write', (p, a, c) => p.startRain(a.input ?? {}, c.user!.email)),

  // developers: webhooks and the API console
  setWebhook: A('operators:write', (p, a, c) => p.setWebhook(String(a.operatorId), { url: a.url, events: a.events }, c.user!.email)),
  hookDeliveries: A('read', (p, a) => p.hookDeliveries(String(a.operatorId), Number(a.limit ?? 100))),
  resendHook: A('operators:write', (p, a, c) => p.resendHook(String(a.id), c.user!.email)),
  testWebhook: A('operators:write', async (p, a, c) => {
    const r = (await operatorApi(p, await p.operator(String(a.operatorId)), { method: 'POST', path: '/v1/webhook/test', query: new URLSearchParams(), body: {} })) as unknown;
    await p.audit(c.user!.email, 'webhook.test', String(a.operatorId));
    return r;
  }),
  /** run an operator API call as that operator, exactly as the live API would (writes are audited as the admin) */
  apiTry: A('operators:write', async (p, a, c) => {
    const op = await p.operator(String(a.operatorId));
    const url = new URL(String(a.path ?? '/v1/games'), 'http://x');
    if (!url.pathname.startsWith('/v1/')) throw new PlatformError('BAD_REQUEST', 'path must start with /v1/');
    const method = String(a.method ?? 'GET').toUpperCase();
    if (method !== 'GET') await p.audit(c.user!.email, 'api.console', op.id, { method, path: url.pathname });
    return operatorApi(p, op, { method, path: url.pathname, query: url.searchParams, body: a.body ?? {} });
  }),

  brand: A('read', async (p, a) => ({
    platform: await p.brand(),
    override: a.scope && a.scope !== 'platform' ? ((await p.operator(String(a.scope))).brand ?? null) : ((await p.settings()).brand ?? null),
    resolved: await p.brand(a.scope && a.scope !== 'platform' ? String(a.scope) : undefined),
  })),
  updateBrand: A('settings:write', (p, a, c) => p.updateBrand(String(a.scope ?? 'platform'), a.brand ?? {}, c.user!.email)),

  settings: A('read', async (p) => {
    const { sessionSecret: _s, ...rest } = await p.settings();
    return rest;
  }),
  /** two-factor sign-in for the signed-in staff member's own account */
  tfa: async (p, a, c) => p.adminTfa(c.user!.id, a.action === 'confirm' ? 'confirm' : a.action === 'off' ? 'off' : 'begin', String(a.code ?? '')),
  updateSettings: A('settings:write', (p, a, c) => p.updateSettings(a.patch, c.user!.email)),
  promos: A('read', (p) => p.promos()),
  updatePromos: A('marketing:write', (p, a, c) => p.updatePromos(a.patch ?? {}, c.user!.email)),
  content: A('read', (p) => p.content()),
  seo: A('read', (p) => p.seo()),
  updateSeo: A('marketing:write', (p, a, c) => p.updateSeo(a.patch ?? {}, c.user!.email)),
  updateContent: A('marketing:write', (p, a, c) => p.updateContent(a.patch ?? {}, c.user!.email)),
};

/** a player as staff see it: never the password hash or salt */
function safePlayer(p: Player): Player {
  const { passwordHash: _h, salt: _s, verify: _v, pwIter: _i, tokenVer: _t, tfaSecret: _ts, tfaPending: _tp, loginFails: _f, lockedUntil: _l, resetHash: _rh, breakUnlock: _bu, ...rest } = p;
  return { ...rest, tfa: !!p.tfaSecret } as Player;
}

/** lobby calls that move money or change an account: only for a signed-in account, never a bare player id */
const ACCOUNT_ONLY = new Set(['sportsPlace', 'sportsMyBets', 'sportsMyLimits', 'chatShareBet', 'chatShareWin', 'chatShareLevel', 'sportsOffer', 'sportsOfferAccept', 'betStackClaim', 'betStackPass', 'betStackDone', 'sportsCashout', 'myCashRequest', 'requestCash', 'myMailPrefs', 'setMailPrefs', 'mySurvey', 'laterSurvey', 'answerSurvey', 'checkIn', 'myPhone', 'setMyPhone', 'verifyMyPhone', 'resendPhoneCode', 'setMySmsTfa', 'myLimits', 'setMyLimits', 'chatPost', 'chatReport', 'security', 'securityAlertsSeen', 'revokeSession', 'signOutOthers', 'changePassword', 'passkeyOptions', 'passkeyAdd', 'passkeyRemove', 'claim', 'rainClaim', 'rainJoin', 'chatSpend', 'testDeposit', 'deposit', 'payments', 'withdraw', 'cancelWithdrawal', 'acceptTerms', 'redeemPack', 'sellPack', 'claimMission', 'tournamentJoin', 'tournamentRebuy', 'tournamentLaunch', 'logout', 'tfa', 'useReferral', 'referralInvite', 'feedbackSurvey', 'myBreak', 'takeBreak', 'breakUnlockCode', 'breakUnlock', 'findPlayers', 'redeemCode', 'sendTip', 'chatRain', 'raffleFree', 'raffleSeen']);
/**
 * On the server, who a lobby call is for comes from the player's session key, never from the page: a signed-in call is
 * pinned to its own account whatever playerId it sends; without a key, account players are refused, and guests
 * (fun play) can't touch real money. The browser Beta is one person's own copy and skips this.
 */
async function lobbyAuth(p: Platform, method: string, args: Args, token: string | undefined): Promise<Args> {
  const who = token ? await p.playerFromToken(token) : undefined;
  if (who) return { ...args, playerId: who.externalId };
  const realMoney = ACCOUNT_ONLY.has(method) || (method === 'launch' && args.mode !== 'fun') || (method === 'openPacks' && !args.demo);
  if (realMoney) throw new PlatformError('UNAUTHORIZED', 'Sign in to do that');
  if (args.playerId !== undefined && args.playerId !== '') {
    const existing = await p.store.get('players', `${HOUSE}:${args.playerId}`);
    if (existing?.email) throw new PlatformError('UNAUTHORIZED', 'Please sign in again');
  }
  return args;
}

const SCOPES: Record<Scope, Record<string, Handler & { perm?: Permission }>> = { game, lobby, admin };

/** Run one RPC. Admin calls need a token (except login); permissions by role. */
/** what the lobby may still ask while the casino is closed for maintenance */
const LOBBY_READ_IN_MAINTENANCE = new Set(['gameRanks', 'land', 'affClick', 'siteStatus', 'content', 'boosts', 'seo', 'games', 'config', 'brand', 'welcomeOffer', 'feed', 'logout']);
/** staff whose session still needs a second factor can only reach these */
const MFA_SETUP = new Set(['me', 'tfa', 'passkeys', 'passkeyOptions', 'passkeyAdd', 'logout']);

export async function dispatch(p: Platform, scope: Scope, method: string, args: Args = {}, token?: string, meta: ReqMeta = {}): Promise<unknown> {
  if (scope === 'admin' && method === 'login') return p.login(String(args.email ?? ''), String(args.password ?? ''), args.code ? String(args.code) : undefined, meta);
  if (scope === 'admin' && method === 'passkeyLoginOptions') return p.adminPasskeyLoginOptions(meta);
  if (scope === 'admin' && method === 'passkeyLogin') return p.adminPasskeyLogin(args.response, meta);
  // an empty back office (a fresh Real Site or server): set up the owner, once
  if (scope === 'admin' && method === 'needsSetup') return { setup: (await p.store.count('admins')) === 0 };
  if (scope === 'admin' && method === 'setupOwner') return p.setupOwner({ email: String(args.email ?? ''), name: String(args.name ?? ''), password: String(args.password ?? '') });
  const h = SCOPES[scope]?.[method];
  if (!h) throw new PlatformError('NOT_FOUND', `${scope}.${method}`);
  // maintenance: the lobby can still read what it shows (content, the status itself); nothing that signs in, plays or moves money
  if ((scope === 'lobby' && !LOBBY_READ_IN_MAINTENANCE.has(method)) || scope === 'game') await p.assertOpen(meta);
  if (scope === 'lobby' && p.playerAuth && !['register', 'login', 'passkeyLogin', 'passkeyLoginOptions', 'requestPasswordReset', 'resetWithCode', 'resetPassword', 'affLogin', 'affAcceptInvite', 'affRequestReset', 'affResetWithCode', 'affPortal', 'affUpdate'].includes(method)) args = await lobbyAuth(p, method, args, token);
  const ctx: { user?: SafeUser; token?: string; meta: ReqMeta } = { token, meta };
  if (scope === 'admin') {
    ctx.user = await p.adminFromToken(token, MFA_SETUP.has(method));
    if (h.perm && !can(ctx.user.role, h.perm)) throw new PlatformError('FORBIDDEN', `${ctx.user.role} cannot ${method}`);
  }
  // every call on a game session runs alone: no interleaved bets, cash-outs or nonce reuse
  if (scope === 'game' && typeof args.session === 'string') return p.withLock('ses:' + args.session, () => h(p, args, ctx));
  return h(p, args, ctx);
}

export type { GameEntry };
