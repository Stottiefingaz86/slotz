/**
 * Sentiment for player chat and survey answers: a small word list tuned to casino chat ("rigged", "never pays",
 * "gg", "big win"), with "not" flipping the next words and "so/really" making them stronger. No outside service:
 * it runs on every message as it's sent. Scores run from -1 (angry) to 1 (delighted); about 0 is neutral.
 * Each message is also tagged with what it's about (payments, games, bonuses, support, the site working).
 */

const WORDS: Record<string, number> = {
  // happy
  love: 3, loving: 3, loved: 3, great: 3, amazing: 4, awesome: 4, best: 3, nice: 2, good: 2, fun: 2, enjoy: 2, enjoying: 2,
  thanks: 2, thank: 2, thx: 2, ty: 2, gg: 2, ggs: 2, wow: 2, cool: 2, sweet: 2, lucky: 2, luck: 1, won: 2, win: 2, winning: 2,
  wins: 2, winner: 2, hit: 1, hits: 1, paid: 2, pays: 1, payout: 1, fast: 2, quick: 1, easy: 1, smooth: 2, legit: 3, fair: 2,
  insane: 2, huge: 2, massive: 2, beautiful: 3, happy: 3, glad: 2, excited: 3, yay: 3, lets: 1, go: 0, banger: 3, fire: 2,
  epic: 3, perfect: 3, brilliant: 3, helpful: 2, friendly: 2, recommend: 2, haha: 1, hahaha: 1, lol: 1, lmao: 1, nicee: 2, niceee: 2,
  congrats: 2, gz: 2, grats: 2, jackpot: 3, profit: 2, cashed: 2, rakeback: 1, generous: 3, top: 1,
  // unhappy
  rigged: -4, scam: -4, scammed: -4, scammers: -4, scamming: -4, fraud: -4, cheat: -3, cheating: -3, cheated: -3, robbed: -4,
  robbery: -4, stolen: -4, steal: -3, stealing: -3, thieves: -4, worst: -4, hate: -3, hating: -3, terrible: -3, horrible: -3,
  awful: -3, bad: -2, sucks: -3, suck: -3, trash: -3, garbage: -3, rubbish: -3, crap: -3, shit: -3, shite: -3, bs: -3,
  wtf: -2, ugh: -2, sad: -2, angry: -3, annoyed: -2, annoying: -2, frustrated: -3, frustrating: -3, disappointed: -3,
  boring: -2, dead: -2, cold: -1, tight: -2, lose: -2, losing: -2, lost: -2, loss: -2, broke: -3, nothing: -1, never: -1,
  slow: -2, waiting: -1, pending: -1, stuck: -2, delayed: -2, delay: -2, refund: -2, ignored: -3, useless: -3, rude: -3,
  bug: -2, bugged: -2, buggy: -2, broken: -3, glitch: -2, glitched: -2, lag: -2, laggy: -2, lagging: -2, crashed: -2,
  crashing: -2, freeze: -2, frozen: -2, error: -2, fail: -2, failed: -2, unfair: -3, joke: -2, ridiculous: -3, pathetic: -3,
  quit: -2, quitting: -2, leaving: -2, done: -1, unplayable: -3, impossible: -2, worthless: -3, fuck: -3, fucking: -2, rip: -1,
};
/** two-word phrases, checked before single words */
const PHRASES: Record<string, number> = {
  'never pays': -4, 'never pay': -4, 'no wins': -3, 'no win': -3, 'cant win': -3, 'can t win': -3, 'not paying': -4, 'wont pay': -4,
  'big win': 4, 'max win': 4, 'nice win': 3, 'good luck': 2, 'well done': 3, 'so good': 3, 'love it': 4, 'love this': 4,
  'waste of': -3, 'not working': -3, 'doesnt work': -3, 'does not': -1, 'no response': -3, 'fast withdrawal': 3,
  'fast payout': 3, 'still waiting': -3, 'where is my': -2, 'give back': -1, 'taking forever': -3,
};
const NEGATE = new Set(['not', 'no', 'never', 'dont', 'don', 'isnt', 'aint', 'cant', 'cannot', 'wont', 'didnt', 'doesnt', 'wasnt', 'nothing']);
const BOOST = new Set(['so', 'very', 'really', 'super', 'extremely', 'too', 'totally', 'absolutely', 'mega', 'soo', 'sooo']);
const EMOJI: [RegExp, number][] = [
  [/[😀😁😂🤣😃😄😆😊😍🥳🤩😎🙌👏🎉❤💚💜💙🔥💰🤑✅👍💯]/gu, 2],
  [/[😡🤬😠😤😭😢😞😔👎💩🤮😒🙄]/gu, -2],
];

export type Topic = 'payments' | 'games' | 'bonuses' | 'support' | 'site' | 'trust';
export const TOPICS: Record<Topic, { label: string; words: RegExp }> = {
  payments: { label: 'Deposits & withdrawals', words: /\b(withdraw\w*|deposit\w*|cash ?out|payout\w*|paid|pays?|payment\w*|crypto|wallet|usdt|btc|eth|kyc|verif\w*)\b/i },
  games: { label: 'Games', words: /\b(slots?|games?|spins?|rigged|rtp|bonus buy|reels?|blackjack|roulette|plinko|dice|chicken|crash game|wheel|scratch|thunder|power monger|lantern|hit rate|max win)\b/i },
  bonuses: { label: 'Bonuses & rewards', words: /\b(bonus\w*|free ?spins?|rakeback|rewards?|vip|missions?|race|rain|promo\w*|cashback|level ?up|tournaments?)\b/i },
  support: { label: 'Support', words: /\b(support|help|agent|ticket|live chat|admin|mods?|staff|respon\w*|email)\b/i },
  trust: { label: 'Trust & fairness', words: /\b(trust\w*|fair|unfair|rigged|scam\w*|legit|honest|licen[cs]\w*|safe|safety|secure|cheat\w*|robbed|provably)\b/i },
  site: { label: 'Site working', words: /\b(lag\w*|bug\w*|glitch\w*|crash(ed|ing)|freez\w*|frozen|error|loading|slow site|broken|down|not working)\b/i },
};

/** words, lowercased and without punctuation (apostrophes dropped, so "can't" reads as "cant") */
const tokens = (text: string) => text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);

export function sentiment(text: string): { score: number; label: 'positive' | 'neutral' | 'negative'; topics: Topic[] } {
  const t = tokens(text);
  let sum = 0;
  for (let i = 0; i < t.length; i++) {
    const two = i + 1 < t.length ? `${t[i]} ${t[i + 1]}` : '';
    let v = PHRASES[two];
    let used = 2;
    if (v === undefined) {
      v = WORDS[t[i]!] ?? 0;
      used = 1;
    }
    if (!v) continue;
    // "not good", "never fun": a negator in the three words before flips it (and softens it)
    const before = t.slice(Math.max(0, i - 3), i);
    if (before.some((w) => NEGATE.has(w)) && !(used === 2 && NEGATE.has(t[i]!))) v = -v * 0.6;
    if (i > 0 && BOOST.has(t[i - 1]!)) v *= 1.5;
    sum += v;
    i += used - 1;
  }
  for (const [re, v] of EMOJI) sum += (text.match(re)?.length ?? 0) * v;
  // shouting and !!! make it stronger either way
  if (sum && /!{2,}/.test(text)) sum *= 1.2;
  if (sum && text.length > 8 && text === text.toUpperCase() && /[A-Z]/.test(text)) sum *= 1.3;
  const score = Math.round((sum / Math.sqrt(sum * sum + 15)) * 1000) / 1000;
  const topics = (Object.keys(TOPICS) as Topic[]).filter((k) => TOPICS[k].words.test(text));
  return { score, label: score >= 0.15 ? 'positive' : score <= -0.15 ? 'negative' : 'neutral', topics };
}
