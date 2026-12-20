/**
 * The RTP the casino sets for an Original (Back office → Games → the game → RTP). 99% is the market standard
 * for crypto Originals; lower takes more of every bet. Table games (roulette, blackjack, craps) keep their
 * standard rules, and slots and scratch cards have their own maths, so only these follow the setting.
 */
export const ORIGINAL_RTPS = [0.99, 0.98, 0.97, 0.96, 0.95, 0.94] as const;
export const RTP_MECHANICS = ['dice', 'plinko', 'wheel', 'crash', 'chicken', 'coinflip'] as const;
export const DEFAULT_ORIGINAL_RTP = 0.99;

export const rtpAdjustable = (mechanic: string | undefined) => (RTP_MECHANICS as readonly string[]).includes(mechanic ?? '');
export const validOriginalRtp = (v: unknown): v is number => typeof v === 'number' && ORIGINAL_RTPS.some((r) => Math.abs(r - v) < 1e-9);
/** a round's tag for the RTP it was played at (only written when below 99%, so older rounds read as 99%) */
export const rtpTag = (rtp: number) => `rtp:${Math.round(rtp * 100)}`;
export const rtpFromTags = (tags: readonly string[] | undefined) => {
  const t = tags?.find((x) => x.startsWith('rtp:'));
  const v = t ? Number(t.slice(4)) / 100 : DEFAULT_ORIGINAL_RTP;
  return validOriginalRtp(v) ? v : DEFAULT_ORIGINAL_RTP;
};
