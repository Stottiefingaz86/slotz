/**
 * Marketing channels: where a visitor came from, in plain names. A tracked link names its channel; a visitor who
 * arrived without one is placed by the site that sent them (t.co is X, l.instagram.com is Instagram, and so on).
 */
export const CHANNELS: [id: string, name: string][] = [
  ['x', 'X'],
  ['instagram', 'Instagram'],
  ['tiktok', 'TikTok'],
  ['telegram', 'Telegram'],
  ['discord', 'Discord'],
  ['youtube', 'YouTube'],
  ['reddit', 'Reddit'],
  ['facebook', 'Facebook'],
  ['kick', 'Kick'],
  ['twitch', 'Twitch'],
  ['influencer', 'Influencer or streamer'],
  ['ads', 'Paid ads'],
  ['email', 'Email'],
  ['other', 'Other'],
];
const NAME = new Map(CHANNELS);
export const channelName = (id: string) => NAME.get(id) ?? id;

/** referring sites that belong to a channel */
const HOSTS: [RegExp, string][] = [
  [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'x'],
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)(t\.me|telegram\.org|telegram\.me)$/, 'telegram'],
  [/(^|\.)(discord\.com|discord\.gg|discordapp\.com)$/, 'discord'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)reddit\.com$/, 'reddit'],
  [/(^|\.)(facebook\.com|fb\.com|messenger\.com)$/, 'facebook'],
  [/(^|\.)kick\.com$/, 'kick'],
  [/(^|\.)twitch\.tv$/, 'twitch'],
];

/**
 * The channel a visit belongs to, from what the landing recorded: a tracked link or campaign (utm_source), a
 * Refer-A-Friend link, an affiliate, a referring site, a search engine, or nothing (direct).
 * Returns the row key and its label.
 */
export function channelOf(source: string, referrer?: string): { key: string; label: string } {
  const s = (source ?? '').toLowerCase();
  if (s.startsWith('campaign:')) {
    const c = s.slice(9);
    const id = NAME.has(c) ? c : c === 'twitter' ? 'x' : c === 'ig' ? 'instagram' : c;
    return { key: id, label: channelName(id) };
  }
  if (s === 'refer-a-friend') return { key: 'refer-a-friend', label: 'Refer-A-Friend' };
  if (s.startsWith('affiliate:')) return { key: 'affiliates', label: 'Affiliates' };
  const host = (referrer || (s !== 'direct' ? s : '')).replace(/^www\./, '');
  if (!host) return { key: 'direct', label: 'Direct (typed or bookmarked)' };
  for (const [re, id] of HOSTS) if (re.test(host)) return { key: id, label: channelName(id) };
  if (/(^|\.)google\./.test(host) || /(^|\.)(bing\.com|duckduckgo\.com|yahoo\.com|yandex\.|ecosia\.org|brave\.com)/.test(host)) return { key: 'search', label: 'Search engines' };
  return { key: `site:${host}`, label: host };
}
