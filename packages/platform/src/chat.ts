/**
 * Chat safety: every message goes through here before anyone sees it (in the browser today; the chat server runs the
 * same rules). Plain text only, with these layers:
 *   1. clean up: invisible characters, look-alike letters, shouting, character spam;
 *   2. spam limits (like Twitch): one message every 2 s, at most 5 in 10 s, no repeats, few mentions;
 *   3. blocked outright: hate speech, threats and self-harm baiting, links, contact details, crypto addresses and the
 *      usual scam lines ("DM me", "double your crypto", "send your seed phrase", fake support);
 *   4. swearing is bleeped, not blocked;
 *   5. each blocked message is a strike; strikes and spam bring mutes that grow (1 min → 5 min → 1 h → 24 h).
 * Staff can add their own blocked and bleeped words in the back office.
 */

export interface ChatState {
  lastAt?: number;
  recent?: { at: number; text: string }[];
  strikes?: number[];
  mutedUntil?: number;
  /** how many mutes so far (each lasts longer than the last) */
  level?: number;
  muteReason?: string;
}

export interface ChatRules {
  maxLen: number;
  /** at least this long between two messages */
  minGapMs: number;
  /** no more than `count` messages in `windowMs` */
  burst: { count: number; windowMs: number };
  /** the same message again within this long is refused */
  dupMs: number;
  maxMentions: number;
  /** mute lengths, one step further each time */
  muteSteps: number[];
  /** strikes within a day before a mute */
  strikesToMute: number;
  /** staff additions */
  extraBlocked?: string[];
  extraMasked?: string[];
  /** messages staff have said are fine: an exact match always goes through */
  extraAllowed?: string[];
}

export const DEFAULT_CHAT_RULES: ChatRules = {
  maxLen: 160,
  minGapMs: 2000,
  burst: { count: 6, windowMs: 20_000 },
  dupMs: 30_000,
  maxMentions: 3,
  muteSteps: [60_000, 300_000, 3_600_000, 86_400_000],
  strikesToMute: 2,
};

export type ChatVerdict =
  | { ok: true; text: string; masked: boolean; state: ChatState }
  | { ok: false; reason: string; kind: 'muted' | 'slow' | 'spam' | 'blocked' | 'empty'; mutedUntil?: number; state: ChatState };

const INVISIBLE = /[\u0000-\u0008\u000B-\u001F\u007F\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF]/g;
/** look-alikes and leetspeak folded to plain letters, so "fr33 cr¥pto" and "ⓕⓡⓔⓔ" match */
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '9': 'g', '@': 'a', $: 's', '!': 'i', '|': 'i', '€': 'e', '¥': 'y', 'ı': 'i' };
const CYRILLIC: Record<string, string> = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ј: 'j', к: 'k', м: 'm', т: 't', н: 'h', в: 'b' };

/** tidy what the player typed: one line, no invisible characters, no long character runs */
export function cleanChat(raw: string, maxLen = 160) {
  let t = String(raw ?? '').normalize('NFKC').replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
  t = t.replace(/(.)\1{3,}/gu, '$1$1$1'); // "noooooooo" → "nooo"
  // SHOUTING: mostly capitals over a few words is lowered
  const letters = t.replace(/[^A-Za-z]/g, '');
  if (letters.length >= 12 && letters.replace(/[^A-Z]/g, '').length / letters.length > 0.7) t = t.toLowerCase();
  return t.slice(0, maxLen);
}

/** the text as the filters read it: lower case, look-alikes and leetspeak folded, and a squashed form with no separators */
export function fold(t: string) {
  const plain = t
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .split('')
    .map((ch) => CYRILLIC[ch] ?? LEET[ch] ?? ch)
    .join('');
  return { words: plain.replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim(), squashed: plain.replace(/[^a-z]/g, '') };
}

/**
 * Hate speech, slurs, threats and self-harm baiting: never shown, and a strike. Stems are matched inside the squashed
 * text, so spacing and symbols ("n.i.g", "f a g") don't get round them. Short stems that occur inside everyday words
 * are matched as whole words only.
 */
const HATE_STEMS = ['nigger', 'nigga', 'faggot', 'retard', 'tranny', 'kike', 'chink', 'spic', 'wetback', 'gook', 'paki', 'raghead', 'towelhead', 'sandnigger', 'coon', 'dyke', 'maricon', 'sudaca', 'panchito', 'mongolo', 'subnormal', 'heil hitler', 'sieg heil', 'gas the', '1488'];
const HATE_WHOLE = new Set(['fag', 'fags', 'kys', 'nig', 'nigs', 'coons', 'spics', 'kikes', 'paki', 'pakis', 'jap', 'japs', 'dykes', 'homo', 'homos']);
const THREATS = [/\bkill (yo)?u(rself)?\b/, /\bkys\b/, /\bgo die\b/, /\bi('ll| will) (find|kill|hurt) (you|u)\b/, /\bhang yourself\b/, /\byou should die\b/, /\bmuerete\b/, /\bte voy a matar\b/];

/** swearing: bleeped (f***), the message still goes through */
const MASK = ['fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'shitty', 'bullshit', 'bitch', 'bitches', 'cunt', 'dick', 'dickhead', 'cock', 'pussy', 'asshole', 'arsehole', 'bastard', 'bollocks', 'wanker', 'twat', 'prick', 'slut', 'whore', 'piss', 'pissed', 'mierda', 'puta', 'puto', 'joder', 'cono', 'cabron', 'gilipollas', 'pendejo', 'verga', 'chingada', 'porra', 'caralho', 'merda', 'foda', 'scheisse', 'arschloch', 'fotze', 'orospu', 'siktir', 'amk'];

/** scams and spam: links, contact details, crypto addresses, and the lines scammers use */
// a dot right between name and ending ("lol.me"), or one spelled out ("lol dot me", "lol(dot)me"); "nice win. me next" is fine
const URL = /(https?:\/\/|www\.)\S+|\b[a-z0-9-]{2,}(\.|\s*\(dot\)\s*|\s*\[dot\]\s*|\sdot\s)(com|net|org|io|gg|xyz|me|co|bet|casino|ru|cc|tk|top|vip|app|link|site|online|club|win|pro)\b/i;
const EMAIL = /[a-z0-9._%+-]+(@|\s*\(at\)\s*|\s*\[at\]\s*|\sat\s)[a-z0-9-]+(\.|\s*\(dot\)\s*|\s*\[dot\]\s*|\sdot\s)[a-z]{2,}\b/i;
const PHONE = /(\+?\d[\d\s().-]{7,}\d)/;
const CRYPTO = /\b(0x[a-f0-9]{40}|(bc1|tb1)[a-z0-9]{20,90}|[13][a-km-zA-HJ-NP-Z1-9]{25,34}|T[a-km-zA-HJ-NP-Z1-9]{33}|[a-km-zA-HJ-NP-Z1-9]{43,44})\b/;
const SCAM = [
  'dm me', 'direct message me', 'message me on', 'add me on', 'hit me up on', 'telegram', 'whatsapp', 'tme', 'discordgg', 'snapchat', 'onlyfans',
  'double your', 'doubling', 'free crypto', 'free btc', 'free money', 'giveaway', 'airdrop', 'send me', 'send it to', 'investment plan', 'guaranteed profit', 'signals group',
  'seed phrase', 'recovery phrase', 'private key', 'secret phrase', 'wallet connect', 'verify your account', 'verify your wallet', 'account suspended',
  'i am admin', 'im admin', 'i am support', 'im support', 'official support', 'customer support here', 'claim your bonus at', 'promo code', 'ref code', 'my code',
  'cashapp', 'paypal me', 'venmo', 'zelle', 'gift card', 'predictor', 'bot that wins', 'sure win',
];

export type Screen = { verdict: 'ok' | 'mask' | 'block'; reason?: string; text: string };

/** what the words say (no rate limits): pass, bleep or block, with the reason shown to the sender */
export function screenChat(raw: string, rules: Pick<ChatRules, 'maxLen' | 'maxMentions' | 'extraBlocked' | 'extraMasked' | 'extraAllowed'> = DEFAULT_CHAT_RULES): Screen {
  const text = cleanChat(raw, rules.maxLen);
  if (!text) return { verdict: 'block', reason: 'Type a message first.', text };
  if ((rules.extraAllowed ?? []).includes(text.toLowerCase())) return { verdict: 'ok', text };
  const { words, squashed } = fold(text);
  const wordList = words.split(' ');
  const has = (stem: string) => {
    const s = stem.replace(/[^a-z]/g, '');
    // a stem with no letters ("1488") would match an emoji-only message, whose words are empty: never block on nothing
    if (!s || !squashed) return false;
    return s.length >= 5 ? squashed.includes(s) : wordList.includes(s) || words.includes(` ${stem} `) || words === stem;
  };
  if (HATE_STEMS.some(has) || /\b1488\b/.test(text) || wordList.some((w) => HATE_WHOLE.has(w)) || THREATS.some((re) => re.test(words)) || (rules.extraBlocked ?? []).some((w) => has(w.toLowerCase())))
    return { verdict: 'block', reason: 'That breaks the chat rules: no hate, slurs or threats.', text };
  if (URL.test(text) || /\b(t\.me|discord\.gg|bit\.ly|tinyurl)\b/i.test(text)) return { verdict: 'block', reason: 'Links aren’t allowed in chat. It keeps everyone safe from scams.', text };
  if (EMAIL.test(text) || PHONE.test(text.replace(/\b(19|20)\d{2}\b/g, ''))) return { verdict: 'block', reason: 'Don’t share contact details in chat: yours or anyone else’s.', text };
  if (CRYPTO.test(text)) return { verdict: 'block', reason: 'Wallet addresses aren’t allowed in chat. Use tips to send money to other players.', text };
  // whole words ("hacksaw" isn't "hack"); long phrases also squashed, so "d.m m.e" or "tele gram" still match
  const padded = ` ${words} `;
  if (SCAM.some((p) => padded.includes(` ${p} `) || (p.replace(/[^a-z]/g, '').length >= 8 && squashed.includes(p.replace(/[^a-z]/g, ''))))) return { verdict: 'block', reason: 'That looks like a scam or an ad, so it wasn’t sent. Staff never ask for your password, codes or wallet in chat.', text };
  if ((text.match(/@[\w.-]+/g) ?? []).length > rules.maxMentions) return { verdict: 'block', reason: `Mention at most ${rules.maxMentions} players in one message.`, text };
  // swearing: bleeped word by word
  const masked = [...MASK, ...(rules.extraMasked ?? []).map((w) => w.toLowerCase())];
  let changed = false;
  const out = text.replace(/[\p{L}\p{N}@$!|*.]+/gu, (tok) => {
    const f = fold(tok).squashed;
    if (f.length >= 3 && masked.some((m) => f === m || (m.length >= 4 && f.startsWith(m)))) {
      changed = true;
      return tok[0] + '*'.repeat(Math.max(2, tok.length - 1));
    }
    return tok;
  });
  return changed ? { verdict: 'mask', text: out } : { verdict: 'ok', text: out };
}

/**
 * The whole check for one message from one player: mutes, spam limits, then the words. Returns the text to show (and
 * the player's new chat state), or why it wasn't sent.
 */
export function moderateChat(raw: string, prev: ChatState = {}, now = Date.now(), rules: ChatRules = DEFAULT_CHAT_RULES): ChatVerdict {
  const st: ChatState = { ...prev, recent: (prev.recent ?? []).filter((r) => r.at > now - Math.max(rules.dupMs, rules.burst.windowMs)), strikes: (prev.strikes ?? []).filter((t) => t > now - 86_400_000) };
  const mute = (why: string): ChatVerdict => {
    const step = Math.min(st.level ?? 0, rules.muteSteps.length - 1);
    st.mutedUntil = now + rules.muteSteps[step]!;
    st.level = (st.level ?? 0) + 1;
    st.muteReason = why;
    st.strikes = [];
    return { ok: false, kind: 'muted', reason: `You’re muted for ${fmtMs(rules.muteSteps[step]!)}: ${why}`, mutedUntil: st.mutedUntil, state: st };
  };
  if (st.mutedUntil && st.mutedUntil > now) return { ok: false, kind: 'muted', reason: `You’re muted for another ${fmtMs(st.mutedUntil - now)}${st.muteReason ? `: ${st.muteReason}` : ''}.`, mutedUntil: st.mutedUntil, state: st };
  if (st.lastAt && now - st.lastAt < rules.minGapMs) return { ok: false, kind: 'slow', reason: 'One message every couple of seconds keeps the chat readable.', state: st };
  if ((st.recent?.filter((r) => r.at > now - rules.burst.windowMs).length ?? 0) >= rules.burst.count) return mute('too many messages too fast');
  const s = screenChat(raw, rules);
  if (s.verdict === 'block') {
    if (!s.text) return { ok: false, kind: 'empty', reason: s.reason!, state: st };
    st.strikes = [...(st.strikes ?? []), now];
    if (st.strikes.length >= rules.strikesToMute) return mute('messages that break the chat rules');
    return { ok: false, kind: 'blocked', reason: s.reason!, state: st };
  }
  const key = fold(s.text).squashed;
  if (st.recent?.some((r) => r.at > now - rules.dupMs && fold(r.text).squashed === key)) return { ok: false, kind: 'spam', reason: 'You just said that. Try something new.', state: st };
  st.lastAt = now;
  st.recent = [...(st.recent ?? []), { at: now, text: s.text }].slice(-10);
  return { ok: true, text: s.text, masked: s.verdict === 'mask', state: st };
}

const fmtMs = (ms: number) => (ms >= 3_600_000 ? `${Math.round(ms / 3_600_000)} hour${ms >= 7_200_000 ? 's' : ''}` : ms >= 60_000 ? `${Math.round(ms / 60_000)} minute${ms >= 120_000 ? 's' : ''}` : `${Math.ceil(ms / 1000)} seconds`);
