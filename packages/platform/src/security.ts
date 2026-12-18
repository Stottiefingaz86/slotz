/**
 * Account security helpers: password rules (common and breached passwords), throwaway email domains, and how a
 * sign-in's device and address are shown to the player. Used by the platform on sign-up, sign-in and password changes.
 */
import { PlatformError } from './types.js';

/** who's asking: filled in by the server from the request (the browser platform knows only its own device) */
/** why rain is paused for an account that shares its device with another (the lobby explains it in full) */
export const RAIN_SHARED_DEVICE = 'Rain is paused on this account: another account signs in on the same device.';

export interface ReqMeta {
  ip?: string;
  ua?: string;
  /** ISO country from the edge (Vercel / Cloudflare header), if any */
  country?: string;
  /** a random id this browser keeps (localStorage), to spot new devices and accounts sharing one */
  device?: string;
  /** the page's origin, for passkeys */
  origin?: string;
  /** town and region from the edge (Vercel headers), if any */
  city?: string;
  region?: string;
  /** what the browser says about itself: time zone, language, screen size */
  tz?: string;
  lang?: string;
  screen?: string;
}

/** the parts of a user agent staff care about: what kind of device, which system and browser (with versions) */
export function uaParts(ua = '') {
  const v = (re: RegExp) => re.exec(ua)?.[1]?.replace(/_/g, '.') ?? '';
  const major = (x: string) => x.split('.').slice(0, 2).join('.');
  const browser = /Edg\//.test(ua) ? `Edge ${major(v(/Edg\/([\d.]+)/))}` : /OPR\//.test(ua) ? `Opera ${major(v(/OPR\/([\d.]+)/))}` : /Firefox\//.test(ua) ? `Firefox ${major(v(/Firefox\/([\d.]+)/))}` : /SamsungBrowser\//.test(ua) ? `Samsung Internet ${major(v(/SamsungBrowser\/([\d.]+)/))}` : /CriOS\//.test(ua) ? `Chrome ${major(v(/CriOS\/([\d.]+)/))}` : /Chrome\//.test(ua) ? `Chrome ${major(v(/Chrome\/([\d.]+)/))}` : /Safari\//.test(ua) && /Version\//.test(ua) ? `Safari ${major(v(/Version\/([\d.]+)/))}` : ua ? 'Other browser' : '';
  const os = /iPhone|iPad|iPod/.test(ua) ? `iOS ${v(/OS ([\d_]+)/)}`.trim() : /Android/.test(ua) ? `Android ${v(/Android ([\d.]+)/)}`.trim() : /Windows NT 10/.test(ua) ? 'Windows 10/11' : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? `macOS ${v(/Mac OS X ([\d_.]+)/)}`.trim() : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : '';
  const kind = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'Tablet' : /iPhone|iPod|Mobile|Android/.test(ua) ? 'Phone' : ua ? 'Desktop' : '';
  const model = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? (/; ([^;)]+?) Build\//.exec(ua)?.[1] ?? /Android [\d.]+; ([^;)]+)\)/.exec(ua)?.[1] ?? '').trim() : /Macintosh/.test(ua) ? 'Mac' : '';
  return { kind, model: model === 'K' ? '' : model, os, browser };
}

/**
 * The passwords attackers try first (top of every leaked-password list). Rejected outright, along with anything that
 * is only one of these plus digits or a symbol. The breach check below covers the rest.
 */
const COMMON = new Set(
  `123456 123456789 12345678 password qwerty asdf asdfasdf zxcvbn zxcvbnm abc abcdef iloveyou1 qwerty123 qwerty1 111111 12345 1234567 1234567890 123123 000000 iloveyou 1q2w3e4r 1qaz2wsx
  qwertyuiop 654321 password1 password123 abc123 abcd1234 qwerty12 aa123456 dragon monkey letmein football baseball welcome
  welcome1 admin admin123 login master sunshine princess starwars passw0rd p@ssw0rd p@ssword trustno1 whatever superman batman
  shadow michael jennifer hunter2 freedom ninja azerty azerty123 zaq12wsx qazwsx 1q2w3e 123qwe 123abc a123456 asdfgh asdfghjkl
  qwe123 qweasd 1234qwer 123321 112233 121212 666666 777777 888888 999999 987654321 123654 159753 147258369 secret secret123
  casino casino123 poker poker123 betting bet365 jackpot jackpot1 lucky777 lucky123 slots slots123 winner winner1 money money123
  changeme changeme1 default access killer charlie donald jordan23 pokemon mustang soccer hockey liverpool chelsea arsenal
  barcelona realmadrid google computer internet samsung iphone11 apple123 summer2024 summer2025 summer2026 winter2025 winter2026
  spring2026 autumn2026 january2026 december2026 password2024 password2025 password2026 raw rawcasino slotzi`.split(/\s+/),
);

/** true when a password is too easy to guess: on the common list, or one of them with a few digits/symbols stuck on */
export function isCommonPassword(pw: string, email = ''): boolean {
  const p = pw.toLowerCase();
  if (COMMON.has(p)) return true;
  const core = p.replace(/[\d!@#$%^&*._\-+=?]+$/, '').replace(/^[\d!@#$%^&*._\-+=?]+/, '');
  if (core.length < 4 || COMMON.has(core)) return true;
  // the email's name in the password ("chris" in chris1986!)
  const local = email.toLowerCase().split('@')[0]?.replace(/[^a-z]/g, '') ?? '';
  if (local.length >= 4 && p.includes(local)) return true;
  // one character repeated, or a straight run (aaaaaaaa, abcdefgh, 12345678)
  if (/^(.)\1+$/.test(p)) return true;
  return false;
}

/** the house rules for a new password (sign-up, change, staff accounts) */
export function checkPasswordRules(pw: string, email = '') {
  if (pw.length < 10) throw new PlatformError('BAD_REQUEST', 'password must be at least 10 characters');
  if (pw.length > 200) throw new PlatformError('BAD_REQUEST', 'password is too long');
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) throw new PlatformError('BAD_REQUEST', 'password needs a letter and a number');
  if (isCommonPassword(pw, email)) throw new PlatformError('BAD_REQUEST', 'that password is too easy to guess: pick something only you would use');
}

/**
 * Has this password appeared in a public breach? Asks Have I Been Pwned's range API with only the first 5 characters
 * of its SHA-1 (k-anonymity: the password never leaves us). Fails open (false) if the service can't be reached in time,
 * so sign-up never depends on it.
 */
export async function isBreachedPassword(pw: string, fetcher: typeof fetch | undefined = globalThis.fetch, timeoutMs = 2500): Promise<boolean> {
  if (!fetcher) return false;
  try {
    const d = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-1', new TextEncoder().encode(pw)));
    const hex = [...d].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    const r = await fetcher(`https://api.pwnedpasswords.com/range/${hex.slice(0, 5)}`, { headers: { 'Add-Padding': 'true' }, signal: ctl.signal }).finally(() => clearTimeout(t));
    if (!r.ok) return false;
    const rest = hex.slice(5);
    for (const line of (await r.text()).split('\n')) {
      const [suffix, count] = line.trim().split(':');
      if (suffix === rest && Number(count) > 0) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/** throwaway inbox providers: sign-ups from these are how bots farm welcome offers and rain */
const DISPOSABLE = new Set(
  `mailinator.com guerrillamail.com guerrillamail.net guerrillamail.org sharklasers.com grr.la 10minutemail.com 10minutemail.net
  10minutemail.co.uk tempmail.com temp-mail.org temp-mail.io tempmail.net tempmail.dev tempmailo.com tempr.email tempinbox.com
  throwawaymail.com trashmail.com trashmail.de trashmail.net yopmail.com yopmail.fr yopmail.net getnada.com nada.email
  dispostable.com maildrop.cc mailnesia.com mintemail.com mohmal.com moakt.com mytemp.email emailondeck.com fakeinbox.com
  fakemail.net spamgourmet.com spambox.us spam4.me mailcatch.com mailpoof.com burnermail.io inboxkitten.com tmail.ws
  tmpmail.org tmpmail.net emailfake.com fakemailgenerator.com luxusmail.org mail.tm mail.gw dropmail.me 33mail.com anonaddy.me
  harakirimail.com mailsac.com mailtemp.net disposablemail.com instaddr.com mail7.io linshiyouxiang.net 1secmail.com
  1secmail.net 1secmail.org esiix.com wwjmp.com xojxe.com yoggm.com kzccv.com qiott.com tempmailaddress.com temporary-mail.net
  minuteinbox.com emltmp.com tmails.net vomoto.com cuvox.de armyspy.com dayrep.com einrot.com fleckens.hu gustr.com jourrapide.com
  rhyta.com superrito.com teleworm.us byom.de discard.email discardmail.com spamex.com mailforspam.com mvrht.net zetmail.com`.split(/\s+/),
);
export function isDisposableEmail(email: string) {
  const domain = email.toLowerCase().split('@')[1] ?? '';
  return DISPOSABLE.has(domain) || [...DISPOSABLE].some((d) => domain.endsWith('.' + d));
}

/** "Chrome on Mac" from a user agent, for the sessions list and sign-in alerts */
export function deviceLabel(ua = '') {
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${b} on ${os}` : b;
}

/** an address shown to the player without giving it away: 81.34.x.x, 2a02:1810:… */
export function maskIp(ip = '') {
  const v4 = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(ip.replace(/^::ffff:/, ''));
  if (v4) return `${v4[1]}.${v4[2]}.x.x`;
  if (ip.includes(':')) return ip.split(':').slice(0, 2).join(':') + ':…';
  return ip ? 'hidden' : '';
}
