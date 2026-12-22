/**
 * Player emails: one house layout (the lobby's look: dark grey, white headings, purple only on the button) and every
 * email the casino sends, written as plain content with {{variables}}. Staff can change the wording and switch most
 * of them off in the back office (Marketing → Emails); sign-in and money emails always go.
 *
 * Writing rules for the content below:
 * - a paragraph, list line or detail row that uses a variable with no value is left out, so one email covers
 *   "first deposit" and "any deposit" without branching;
 * - **bold** works in body text; a line starting "- " is a list item, and an emoji at its start becomes its icon.
 */

/** what an email is about: decides whether the player can turn it off (Settings → Emails) */
export type MailCat = 'account' | 'money' | 'partner' | 'rewards' | 'tours' | 'boosts' | 'news' | 'social';
/** the kinds a player can switch off, with the words used in their settings and in each email's footer */
export const MAIL_PREFS: { cat: Exclude<MailCat, 'account' | 'money' | 'partner'>; label: string; hint: string }[] = [
  { cat: 'tours', label: 'Tournaments', hint: 'A heads-up before a tournament you joined starts, and your result' },
  { cat: 'boosts', label: 'Supercharges', hint: 'When a rakeback or VIP boost goes live' },
  { cat: 'rewards', label: 'Rewards and VIP', hint: 'Free spins, gifts, level-ups and friends who join with your link' },
  { cat: 'news', label: 'Tips and news', hint: 'Getting started, new games and what’s on this week' },
  { cat: 'social', label: 'Chat mentions', hint: 'When someone @mentions you in the chat' },
];
/** emails players can't turn off: codes, security and money */
export const ALWAYS_SENT: MailCat[] = ['account', 'money', 'partner'];

export interface EmailDef {
  id: string;
  group: string;
  name: string;
  /** when it goes out, in staff words */
  when: string;
  cat: MailCat;
  /** can't be switched off (sign-in codes) */
  locked?: boolean;
  /** banner art behind the heading (a site path); a variable like {{art}} for per-email art */
  hero?: string;
  /** small label on the banner */
  sticker?: string;
  subject: string;
  /** the grey line inboxes show after the subject */
  preheader: string;
  heading: string;
  body: string;
  /** a 6-digit code block */
  code?: boolean;
  codeNote?: string;
  rows?: [string, string][];
  cta?: string;
  /** where the button goes: a lobby path (vip-club, casino/originals) or a variable holding a full link */
  link?: string;
  note?: string;
  /** made-up values for the preview and test sends */
  sample: Record<string, string>;
}

/** what staff can change on an email (Marketing → Emails) */
export interface EmailOverride {
  on?: boolean;
  subject?: string;
  preheader?: string;
  heading?: string;
  body?: string;
  cta?: string;
}
export const EDITABLE = ['subject', 'preheader', 'heading', 'body', 'cta'] as const;

const ME = { name: 'Chris', email: 'chris@example.com' };
const site = 'Raw Casino';

export const EMAILS: EmailDef[] = [
  // ------------------------------------------------------------------ sign-in and codes
  {
    id: 'signup-code', group: 'Sign-up and sign-in', name: 'Sign-up code', when: 'Someone signs up, or asks for a new code', cat: 'account', locked: true,
    subject: '{{code}} is your Raw Casino code', preheader: 'Enter it to finish signing up. It works for 15 minutes.',
    heading: 'Confirm your email', body: 'Enter this code to finish signing up.', code: true, codeNote: 'Works for 15 minutes',
    note: 'Didn’t sign up? You can ignore this email, and nobody can use the account without this code.', sample: { code: '482 913' },
  },
  {
    id: 'verify-reminder', group: 'Sign-up and sign-in', name: 'Confirm your email (reminder)', when: '1 hour, 1 day and 3 days after sign-up, until the email is confirmed', cat: 'account',
    hero: 'art/banners/welcome.jpg', sticker: 'One step left',
    subject: 'You’re one step away, {{name}}', preheader: 'Here’s a fresh code to finish signing up.',
    heading: 'Finish signing up', body: 'You signed up but haven’t confirmed your email yet. Enter this code on the site and your account is ready to play.\n\n{{offerLine}}',
    code: true, codeNote: 'Works for 24 hours', cta: 'Finish signing up', link: '', sample: { ...ME, code: '207 664', offerLine: 'Your welcome offer is waiting: **50 free spins on Power Monger** with your first deposit.' },
  },
  {
    id: 'break-unlock', group: 'Sign-up and sign-in', name: 'End a break early: code', when: 'A player on a break asks to end it early', cat: 'account', locked: true,
    subject: '{{code}} ends your break early', preheader: 'It works for 15 minutes.',
    heading: 'End your break early?', body: 'You took a break until {{until}}. Enter this code on the site only if you’re sure you want to play again now.', code: true, codeNote: 'Works for 15 minutes',
    note: 'Didn’t ask for this? Ignore it: your break carries on. If gambling doesn’t feel fun any more, talk to someone: support is here around the clock.', sample: { code: '482 913', until: 'Sun 20 Dec, 22:56' },
  },
  {
    id: 'reset-code', group: 'Sign-up and sign-in', name: 'Password reset code', when: 'A player asks to reset their password', cat: 'account', locked: true,
    subject: '{{code}} is your password reset code', preheader: 'It works for 15 minutes.',
    heading: 'Reset your password', body: 'Enter this code to choose a new password.', code: true, codeNote: 'Works for 15 minutes',
    note: 'Didn’t ask for this? Ignore it: your password hasn’t changed.', sample: { code: '915 302' },
  },
  // ------------------------------------------------------------------ account and security
  {
    id: 'new-device', group: 'Account and security', name: 'New sign-in', when: 'An account is signed in on a device we haven’t seen before', cat: 'account',
    subject: 'New sign-in to your Raw Casino account', preheader: '{{device}}, {{where}}. Was this you?',
    heading: 'New sign-in to your account', body: 'Your account was just signed in on a new device. If this was you, there’s nothing to do.',
    rows: [['Device', '{{device}}'], ['Where', '{{where}}'], ['When', '{{when}}']], cta: 'Check my account', link: 'settings',
    note: 'Not you? Change your password now and sign out your other devices in Settings → Security.', sample: { device: 'Chrome on Mac', where: 'Spain', when: '19 Dec, 19:42 UTC' },
  },
  {
    id: 'security-change', group: 'Account and security', name: 'Security change', when: 'Password, 2-step, passkey, mobile number or limits change', cat: 'account',
    subject: '{{what}}', preheader: 'A change to your Raw Casino account security.',
    heading: '{{what}}', body: 'We’re letting you know about a change to your account’s security.', rows: [['When', '{{when}}']], cta: 'Review my security', link: 'settings',
    note: 'Didn’t make this change? Reset your password right away and contact support.', sample: { what: 'Your password was changed', when: '19 Dec, 19:42 UTC' },
  },
  {
    id: 'kyc-required', group: 'Account and security', name: 'Verify your identity', when: 'Staff ask a player for ID documents', cat: 'account',
    subject: 'We need to verify your identity', preheader: 'Upload your documents to keep withdrawing.',
    heading: 'Please verify your identity', body: 'To keep your account safe and to send withdrawals, we need to check who you are. It takes a couple of minutes: a photo of your ID and proof of address.',
    cta: 'Upload documents', link: 'settings', note: 'We only use your documents to check your identity, as the law requires.', sample: {},
  },
  {
    id: 'kyc-verified', group: 'Account and security', name: 'Identity verified', when: 'A player’s documents are approved', cat: 'account',
    subject: 'You’re verified', preheader: 'Withdrawals are open on your account.',
    heading: 'You’re verified', body: 'Thanks, {{name}}. Your documents are approved and withdrawals are open on your account.', cta: 'Open the casino', link: 'casino', sample: { ...ME },
  },
  {
    id: 'team-message', group: 'Account and security', name: 'Message from the team', when: 'Staff send a player a message with Email ticked', cat: 'account',
    subject: '{{title}}', preheader: '{{body}}', heading: '{{title}}', body: '{{body}}', cta: 'Open the casino', link: '{{link}}',
    sample: { title: 'Your withdrawal limit is now higher', body: 'Good news: we’ve raised your daily withdrawal limit to $25,000.', link: '' },
  },
  // ------------------------------------------------------------------ money
  {
    id: 'deposit', group: 'Money', name: 'Deposit arrived', when: 'A deposit lands in a player’s balance', cat: 'money',
    subject: 'Your ${{amount}} deposit has arrived', preheader: 'It’s in your balance and ready to play.',
    heading: '${{amount}} is in your balance', body: 'Your deposit has arrived and it’s ready to play.\n\n{{welcomeLine}}',
    rows: [['Amount', '${{amount}}'], ['Paid with', '{{method}}'], ['When', '{{when}}']], cta: 'Play now', link: 'casino',
    sample: { amount: '100.00', method: 'USDT on Tron', when: '19 Dec, 19:42 UTC', welcomeLine: 'It’s your first deposit, so your welcome gift is ready too: **50 free spins on Power Monger**.' },
  },
  {
    id: 'withdrawal-requested', group: 'Money', name: 'Withdrawal requested', when: 'A player asks to withdraw', cat: 'money',
    subject: 'We’ve got your ${{amount}} withdrawal', preheader: 'We’ll email you as soon as it’s sent.',
    heading: 'Withdrawal requested', body: 'We’ve got your request and we’re processing it now. We’ll email you as soon as it’s sent.',
    rows: [['Amount', '${{amount}}'], ['Coin', '{{coin}}'], ['Network', '{{network}}'], ['To', '{{address}}']], cta: 'See my transactions', link: 'transactions',
    note: 'Didn’t ask for this? Contact support straight away.', sample: { amount: '250.00', coin: 'USDT', network: 'Tron', address: 'TXa4…9f2Q' },
  },
  {
    id: 'withdrawal-sent', group: 'Money', name: 'Withdrawal sent', when: 'A withdrawal is approved and sent', cat: 'money',
    subject: 'Your ${{amount}} is on its way', preheader: 'Sent to your wallet.',
    heading: 'Your withdrawal is on its way', body: 'We’ve sent it. Depending on the network it should reach your wallet in a few minutes.',
    rows: [['Amount', '${{amount}}'], ['Coin', '{{coin}}'], ['Network', '{{network}}']], cta: 'See my transactions', link: 'transactions', sample: { amount: '250.00', coin: 'USDT', network: 'Tron' },
  },
  {
    id: 'withdrawal-rejected', group: 'Money', name: 'Withdrawal not sent', when: 'Staff turn down a withdrawal', cat: 'money',
    subject: 'Your withdrawal wasn’t sent', preheader: 'The money is back in your balance.',
    heading: 'Your withdrawal wasn’t sent', body: 'We couldn’t send your ${{amount}} withdrawal, so the money is back in your balance.\n\n**Why:** {{reason}}',
    cta: 'Contact support', link: 'settings', sample: { amount: '250.00', reason: 'The address is on a network we don’t support.' },
  },
  {
    id: 'cash-given', group: 'Money', name: 'Cash added', when: 'Staff give a player the cash they asked for (Money → Cash requests)', cat: 'money', hero: 'art/banners/rewards.jpg', sticker: 'Cash added',
    subject: '${{amount}} is in your balance', preheader: 'Ready to play now.', heading: '${{amount}} is in your balance',
    body: 'We’ve added **${{amount}}** to your account, so you’re ready to play.\n\n{{welcomeLine}}', cta: 'Play now', link: 'casino',
    sample: { amount: '100.00', welcomeLine: 'Your welcome gift is ready too: **50 free spins on Power Monger**.' },
  },
  {
    id: 'cash-declined', group: 'Money', name: 'Cash request not given', when: 'Staff turn down a cash request', cat: 'money',
    subject: 'About your cash request', preheader: 'We couldn’t add it this time.', heading: 'We couldn’t add cash this time',
    body: 'Thanks for asking. We couldn’t add cash to your account this time.\n\n**Why:** {{reason}}', cta: 'Open the casino', link: 'casino', sample: { reason: 'You asked very recently. Try again tomorrow.' },
  },
  // ------------------------------------------------------------------ rewards and VIP
  {
    id: 'level-up', group: 'Rewards and VIP', name: 'VIP level up', when: 'A player reaches a new VIP level', cat: 'rewards', hero: 'art/banners/vip-match.jpg?v=2', sticker: 'Level up',
    subject: 'You reached {{level}}', preheader: '{{bonusLine}}', heading: 'You reached {{level}}',
    body: 'Nice play, {{name}}. Every level makes your rewards better.\n\n{{bonusLine}}\n\n- 💸 **{{rakeback}} rakeback** on every bet you place', cta: 'See my rewards', link: 'vip-club',
    sample: { ...ME, level: 'Silver', bonusLine: 'Your **$50 level-up bonus** is waiting in Rewards.', rakeback: '0.7%' },
  },
  {
    id: 'free-spins', group: 'Rewards and VIP', name: 'Free spins added', when: 'The team gives a player free spins or free bets', cat: 'rewards', hero: '{{art}}', sticker: 'Free {{spinWord}}',
    subject: '{{count}} free {{spinWord}} on {{game}}', preheader: 'Ready to play now. They last {{days}} days.',
    heading: '{{count}} free {{spinWord}} on {{game}}', body: 'They’re in your account and ready to play, worth **${{bet}} each**. Use them within {{days}} days.',
    cta: 'Play them now', link: '{{gameLink}}', sample: { count: '25', spinWord: 'spins', game: 'Power Monger', bet: '0.20', days: '7', art: 'art/thunder-wheel/promo.jpg', gameLink: 'casino/games/thunder-wheel' },
  },
  {
    id: 'campaign', group: 'Rewards and VIP', name: 'Campaign gift', when: 'A player gets a campaign reward (Marketing → Campaigns)', cat: 'rewards', hero: '{{art}}', sticker: 'A gift for you',
    subject: '{{reward}} for you, {{name}}', preheader: 'It’s already in your account.', heading: '{{reward}} is yours',
    body: 'We’ve added **{{reward}}** to your account. No code, nothing to claim: it’s ready now.\n\n{{expiryLine}}', cta: 'Use it now', link: '{{gameLink}}',
    sample: { ...ME, reward: '25 free spins', art: 'art/banners/rewards.jpg', gameLink: 'casino', expiryLine: 'Use them within 7 days.' },
  },
  {
    id: 'friend-joined', group: 'Rewards and VIP', name: 'A friend joined', when: 'Someone signs up with a player’s referral link', cat: 'rewards', hero: 'art/refer/promo.jpg', sticker: 'Refer a friend',
    subject: '{{friend}} joined with your link', preheader: 'You earn on every bet they place.', heading: '{{friend}} joined with your link',
    body: 'You’ll earn a share of every bet they place, paid into your balance. The more friends, the more you earn.', cta: 'Invite more friends', link: 'refer-a-friend', sample: { friend: 'luckyfox' },
  },
  {
    id: 'tip-received', group: 'Money', name: 'Tip received', when: 'Another player sends this player a tip', cat: 'money', hero: 'art/banners/rewards.jpg', sticker: 'Tip',
    subject: '{{from}} sent you a ${{amount}} tip', preheader: 'It’s in your balance now.', heading: '{{from}} tipped you ${{amount}}',
    body: 'It’s already in your balance. {{noteLine}}', cta: 'Play now', link: 'casino', sample: { from: 'luckyfox', amount: '10.00', noteLine: '' },
  },
  {
    id: 'raffle-soon', group: 'Rewards and VIP', name: 'Raffle draw soon', when: 'One hour before the Weekly Raffle draw (to players holding a ticket)', cat: 'rewards', hero: 'art/banners/raffle.jpg?v=4', sticker: 'Live draw',
    subject: 'Raffle #{{no}} draws {{when}}', preheader: 'You have {{held}} in. {{winners}} tickets win ${{each}} each.', heading: 'The Weekly Raffle draws {{when}}',
    body: 'You have {{held}} in Raffle #{{no}}. {{winners}} winning tickets come out live and win ${{each}} each, paid straight to the balance. Watch it happen, or play before the draw to earn more tickets.', cta: 'Watch the draw', link: 'promotions/raffle', sample: { no: '3', tickets: '4', held: '4 tickets', winners: '10', each: '100', prize: '1000', when: 'in 1 hour' },
  },
  {
    id: 'raffle-won', group: 'Rewards and VIP', name: 'Raffle win', when: 'A player’s ticket is drawn in the Weekly Raffle', cat: 'rewards', hero: 'art/banners/raffle.jpg?v=4', sticker: 'Winning ticket',
    subject: 'Your raffle ticket won ${{amount}}', preheader: '{{drawn}} drawn in Raffle #{{no}}.', heading: 'You won ${{amount}} in the Weekly Raffle',
    body: '{{drawn}} drawn in Raffle #{{no}}. The money is already in your balance. Next week’s draw is open now: your free ticket is waiting.', cta: 'See the draw', link: 'promotions/raffle', sample: { amount: '100', tickets: '#000042', drawn: 'Ticket #000042 was', no: '3' },
  },
  {
    id: 'raffle-drawn', group: 'Rewards and VIP', name: 'Raffle results', when: 'The Weekly Raffle is drawn (to players who had a ticket and didn’t win)', cat: 'rewards', hero: 'art/banners/raffle.jpg?v=4', sticker: 'Raffle',
    subject: 'Raffle #{{no}} is drawn', preheader: '{{winners}} tickets won ${{each}} each.', heading: 'Raffle #{{no}}: the winning tickets are out',
    body: 'You had {{held}} in. {{winners}} tickets won ${{each}} each: not yours this time. Next week’s draw is open, and your free ticket is waiting.', cta: 'Get this week’s ticket', link: 'promotions/raffle', sample: { no: '3', winners: '10', each: '100', tickets: '4', held: '4 tickets' },
  },
  {
    id: 'chat-mention', group: 'Rewards and VIP', name: 'Mentioned in chat', when: 'Someone @mentions the player in the chat (at most one email every 30 minutes)', cat: 'social', hero: 'art/banners/rewards.jpg', sticker: 'Chat',
    subject: '{{from}} mentioned you in the chat', preheader: '“{{text}}”', heading: '{{from}} mentioned you',
    body: '“{{text}}”', cta: 'Reply in the chat', link: '?chat=1', sample: { from: 'luckyfox', text: '@you nice win!' },
  },
  {
    id: 'refer-invite', group: 'Rewards and VIP', name: 'Invite from a friend', when: 'A player invites a friend by email from Refer a friend (to the friend, once)', cat: 'partner', hero: 'art/refer/promo.jpg', sticker: 'You’re invited',
    subject: '{{inviter}} invited you to Raw Casino', preheader: 'Join with their link: originals, slots, rakeback and a Daily Race.', heading: '{{inviter}} thinks you’ll like Raw Casino',
    body: 'Sign up with their link and you’re in: provably fair originals, our own slots, rakeback on every bet and a Daily Race with cash prizes.\n\nYou got this email because {{inviter}} entered your address. We won’t email you again unless you sign up.', cta: 'Join with their link', link: '?r={{code}}&inv={{token}}', sample: { inviter: 'luckyfox', code: 'ABC123', token: 'sample' },
  },
  // ------------------------------------------------------------------ tournaments and boosts
  {
    id: 'tour-soon', group: 'Tournaments and boosts', name: 'Tournament starting', when: '10 minutes before a tournament the player joined', cat: 'tours', hero: 'art/banners/tournaments.jpg', sticker: 'Starting soon',
    subject: '{{tour}} starts in {{mins}} minutes', preheader: 'You’re in. Everyone starts level.', heading: '{{tour}} starts in {{mins}} minutes',
    body: 'You’re in. Everyone starts level, and the top 10 by profit share the prize pool.', rows: [['Starts', '{{starts}}'], ['Prize pool', '{{pool}}']],
    cta: 'Go to the tournament', link: 'promotions/tournaments', sample: { tour: 'Friday Night Showdown', mins: '10', starts: '20:00 UTC', pool: '$1,000' },
  },
  {
    id: 'tour-open', group: 'Tournaments and boosts', name: 'Tournament starting (to everyone)', when: '30 minutes before a tournament that’s announced to all players (Marketing → Tournaments)', cat: 'tours', hero: 'art/banners/tournaments.jpg', sticker: 'Join now',
    subject: '{{tour}} starts in {{mins}} minutes', preheader: 'Entry {{entry}}. Everyone starts level.', heading: '{{tour}} starts soon',
    body: 'There’s still time to get in. Everyone starts with the same credits, and the top 10 by profit share the prize pool.', rows: [['Starts', '{{starts}}'], ['Entry', '{{entry}}'], ['Prize pool', '{{pool}}']],
    cta: 'Join now', link: 'promotions/tournaments', sample: { tour: 'Blackjack Evening', mins: '30', starts: '20:00 UTC', entry: '$5', pool: '$500' },
  },
  {
    id: 'tour-won', group: 'Tournaments and boosts', name: 'Tournament prize', when: 'A tournament ends and the player finished in the prizes', cat: 'tours', hero: 'art/banners/tournaments.jpg', sticker: 'Winner',
    subject: 'You finished #{{rank}} in {{tour}}', preheader: '${{prize}} is in your balance.', heading: 'You finished #{{rank}}',
    body: 'Great playing in **{{tour}}**. Your prize of **${{prize}}** is already in your balance.', cta: 'See upcoming tournaments', link: 'promotions/tournaments',
    sample: { tour: 'Friday Night Showdown', rank: '3', prize: '120.00' },
  },
  {
    id: 'boost-live', group: 'Tournaments and boosts', name: 'Supercharge live', when: 'A boost window starts (Marketing → Boosts)', cat: 'boosts', hero: '{{art}}', sticker: 'Supercharged',
    subject: '{{boost}} is on now', preheader: '{{what}} until {{ends}}.', heading: '{{boost}} is on',
    body: '{{whatCap}}, right now. It ends at **{{ends}}**, so don’t miss it.', rows: [['Boost', 'X{{x}}'], ['Ends', '{{ends}}']], cta: 'Play now', link: 'casino',
    sample: { boost: 'Saturday Rakeback Hour', what: 'every bet earns X3 rakeback', whatCap: 'Every bet earns X3 rakeback', ends: '21:00 UTC', x: '3', art: 'art/banners/rewards-hot.jpg' },
  },
  // ------------------------------------------------------------------ new games
  {
    id: 'game-launch', group: 'New games', name: 'New game is live', when: 'A new game goes live on the site (Games → Launches), to everyone who takes Tips and news emails', cat: 'news', hero: '{{art}}', sticker: 'New game',
    subject: 'New on Raw Casino: {{game}}', preheader: '{{line}}', heading: '{{game}} is here',
    body: '{{about}}\n\nIt’s live now. Try it in demo first, or play for real: every round is provably fair.', rows: [['Max win', '{{maxWin}}'], ['RTP', '{{rtp}}']],
    cta: 'Play {{game}}', link: '{{gameLink}}',
    sample: { game: 'Coin Flip', kind: 'a new Raw Original', about: 'Heads or tails. Flip one coin for 1.98×, or go for a target: up to 20 coins, and pick how many must land on your side.', line: 'Heads or tails, up to 1,038,090×.', maxWin: '1,038,090×', rtp: '99%', art: 'art/coinflip/promo.jpg', gameLink: 'casino/games/coin-flip' },
  },
  // ------------------------------------------------------------------ new features
  {
    id: 'feature-bet-stacks', group: 'New games', name: 'New feature: Bet Stacks', when: 'Sent from Marketing → What’s new, to everyone who takes Tips and news emails', cat: 'news', hero: 'art/banners/bet-stacks-news.jpg', sticker: 'New feature',
    subject: 'New on Raw Casino: Bet Stacks', preheader: 'Picks made for you, boosted for 12 seconds.', heading: 'Meet Bet Stacks',
    body: 'A stack of picks made for you, from the teams, leagues and sports you bet on.\n\n- ⚡ **Boosted for 12 seconds**: each pick pays 15% more on its winnings while its timer runs\n- 👉 **Swipe to skip**, tap Add to put it in your bet slip\n- 🎰 **Free bets on our games** turn up in the stack too: claim them and play them from Rewards\n\nYou’ll find Bet Stacks in the menu under Rewards.',
    rows: [['Boost', '+15% on winnings'], ['Timer', '12 seconds a pick']], cta: 'Open Bet Stacks', link: 'sports', sample: {},
  },
  // ------------------------------------------------------------------ the first week
  {
    id: 'welcome', group: 'First week', name: 'Day 0: Welcome', when: 'Straight after a player confirms their email', cat: 'news', hero: 'art/banners/welcome.jpg', sticker: 'Welcome',
    subject: 'Welcome to Raw Casino, {{name}}', preheader: 'Here’s what makes us different.', heading: 'Welcome, {{name}}',
    body: 'You’re in. Here’s what you get at Raw Casino:\n\n- 🎰 **Originals** you won’t find anywhere else, made by our own studio\n- 💸 **Rakeback on every bet**, win or lose, paid any time\n- ⚡ **Fast crypto withdrawals**, no waiting around\n- 🔒 **Provably fair** results you can check yourself\n\n{{offerLine}}',
    cta: '{{ctaLabel}}', link: 'casino', sample: { ...ME, offerLine: 'Make your first deposit and get **50 free spins on Power Monger**.', ctaLabel: 'Make my first deposit' },
  },
  {
    id: 'series-originals', group: 'First week', name: 'Day 1: Our Originals', when: 'One day after sign-up', cat: 'news', hero: '{{art}}', sticker: 'Raw Originals',
    subject: 'Games you won’t find anywhere else', preheader: 'Made in-house: {{games}}.', heading: 'Meet the Originals',
    body: 'Our studio makes its own games, and they only live here. Start with **{{gotw}}**, this week’s Game of the Week.\n\n- ⚡ **Slots** with big features and max wins up to {{maxWin}}\n- 📈 **Crash, Plinko, Dice and Wheel** for fast rounds\n- ✅ Every result is **provably fair**\n\nOriginals also count **double** towards your VIP level.',
    cta: 'Play {{gotw}}', link: '{{gameLink}}', sample: { games: 'Power Monger, Lantern Lode, Crash and more', gotw: 'Power Monger', maxWin: '5,000×', art: 'art/banners/welcome.jpg', gameLink: 'casino/originals' },
  },
  {
    id: 'series-rewards', group: 'First week', name: 'Day 2: Rewards', when: 'Two days after sign-up', cat: 'news', hero: 'art/banners/rewards.jpg', sticker: 'Rewards',
    subject: 'Every bet pays you back', preheader: 'Rakeback, cash drops and daily missions.', heading: 'Every bet pays you back',
    body: 'At Raw Casino you earn on every bet, win or lose.\n\n- 💸 **Rakeback**: a share of every bet, claim it whenever you like\n- 🗓️ **Weekly and Monthly Cash Drops**: a percentage of what you play, paid out in cash\n- 🎯 **Daily missions**: hit the target, collect the reward\n- ⚡ **Supercharges**: boosted rakeback hours, we’ll email you when one is live',
    cta: 'See my rewards', link: 'vip-club', sample: {},
  },
  {
    id: 'series-vip', group: 'First week', name: 'Day 3: VIP Club', when: 'Three days after sign-up', cat: 'news', hero: 'art/banners/vip-match.jpg?v=2', sticker: 'VIP Club',
    subject: 'Your VIP journey starts now', preheader: 'Level up for bigger rewards.', heading: 'Level up, earn more',
    body: 'Every bet moves you up the VIP Club. Each level pays a **level-up bonus** and each tier raises your rakeback, from Bronze all the way to Obsidian.\n\n{{levelLine}}',
    cta: 'See the VIP Club', link: 'vip-club', sample: { levelLine: 'You’re at **Bronze 2** right now, **38%** of the way to the next level.' },
  },
  {
    id: 'series-compete', group: 'First week', name: 'Day 5: Tournaments', when: 'Five days after sign-up', cat: 'news', hero: 'art/banners/race.jpg', sticker: 'Compete',
    subject: 'Play against everyone else', preheader: 'Tournaments, the Daily Race and chat rains.', heading: 'Play against everyone else',
    body: 'Some of the best prizes come from competing.\n\n- 🏆 **Tournaments**: everyone starts level, the top 10 by profit share the pool\n- 🏁 **The Daily Race**: climb the leaderboard just by playing\n- 🌧️ **Chat rains**: free money dropped in chat, just join in',
    cta: 'See what’s on', link: 'promotions', sample: {},
  },
  {
    id: 'series-nudge', group: 'First week', name: 'Day 7: Welcome offer (no deposit yet)', when: 'A week after sign-up, if they haven’t deposited', cat: 'news', hero: 'art/banners/welcome.jpg', sticker: 'Still waiting',
    subject: 'Your welcome offer is still here, {{name}}', preheader: '{{offerShort}}', heading: 'Your welcome offer is still here',
    body: 'You haven’t made your first deposit yet, so your welcome offer is still waiting.\n\n{{offerLine}}\n\nDeposit in crypto in a minute, and your rakeback starts with your very first bet.',
    cta: 'Claim my offer', link: 'casino', sample: { ...ME, offerShort: '50 free spins with your first deposit.', offerLine: 'Make your first deposit and get **50 free spins on Power Monger**.' },
  },
  {
    id: 'series-week', group: 'First week', name: 'Day 7: Your first week', when: 'A week after sign-up, if they have deposited', cat: 'news', hero: 'art/banners/vip-match.jpg?v=2', sticker: 'Week one',
    subject: 'Your first week at Raw Casino', preheader: 'Here’s where you are, and what’s next.', heading: 'Your first week',
    body: 'Thanks for playing with us, {{name}}. Here’s where you are:', rows: [['VIP level', '{{level}}'], ['Rakeback rate', '{{rakeback}}'], ['Next level', '{{nextLine}}']],
    cta: 'Keep playing', link: 'casino', note: 'Tip: Originals count double towards your next level.', sample: { ...ME, level: 'Bronze 3', rakeback: '0.6%', nextLine: '62% of the way there' },
  },
  // ------------------------------------------------------------------ partners
  {
    id: 'partner-invite', group: 'Partners', name: 'Partner invite', when: 'Staff invite an affiliate to the partner area', cat: 'partner',
    subject: 'Your Raw Casino partner area', preheader: 'Set your password to see your links, players and earnings.', heading: 'Welcome aboard, {{name}}',
    body: 'Set your password to open your partner area: your links, players, earnings and banners.', cta: 'Set my password', link: '{{link}}', note: 'The link works for 7 days.',
    sample: { name: 'Crypto Reviews', link: '' },
  },
  {
    id: 'partner-code', group: 'Partners', name: 'Partner reset code', when: 'A partner asks to reset their password', cat: 'partner', locked: true,
    subject: '{{code}} is your partner area code', preheader: 'It works for 15 minutes.', heading: 'Reset your partner password', body: 'Enter this code to choose a new password.',
    code: true, codeNote: 'Works for 15 minutes', sample: { code: '731 058' },
  },
];
export const emailDef = (id: string) => EMAILS.find((e) => e.id === id);
void site;

// ------------------------------------------------------------------ rendering

/** the house look (the lobby's tokens) */
const C = { bg: '#0e1318', card: '#191f24', s2: '#222a31', line: '#2a333b', text: '#f0f2f4', text2: '#abbdcb', muted: '#7a8f9e', cta: '#7b5cff' };
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/**
 * The Gmail app on iPhone turns a dark email light in dark mode (it inverts every colour). Two fixes keep ours dark:
 * a background painted as a one-colour gradient is left alone, and text wrapped in two blend layers (screen over
 * difference) has Gmail's inversion cancelled out. Both only switch on in the Gmail app (the `u + .body` selector);
 * every other inbox shows the plain colours.
 */
const keep = (c: string) => `background-color:${c};background-image:linear-gradient(${c},${c})`;
const tx = (html: string) => `<span class="gs"><span class="gd">${html}</span></span>`;
/** a box with a 1px outline: Gmail would flip a border to white, so the outline is a painted frame around the box */
const framed = (inner: string, bg: string, radius: number, pad: string, extra = '') =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:${radius}px;${keep(C.line)};${extra}"><tr><td style="padding:1px;border-radius:${radius}px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:${radius - 1}px;${keep(bg)}"><tr><td align="center" style="padding:${pad};border-radius:${radius - 1}px">${inner}</td></tr></table></td></tr></table>`;
const rule = (mt = 0) => `<div style="height:1px;line-height:1px;font-size:0;margin-top:${mt}px;${keep(C.line)}">&nbsp;</div>`;
const escHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const VAR = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
/** true when every variable the text uses has a value (a line with an empty one is left out) */
const filled = (s: string, v: Record<string, string>) => [...s.matchAll(VAR)].every((m) => (v[m[1]!] ?? '').trim() !== '');
const fill = (s: string, v: Record<string, string>) => s.replace(VAR, (_, k: string) => v[k] ?? '');
/** **bold** to <strong>, after escaping */
const inline = (s: string, v: Record<string, string>) =>
  escHtml(fill(s, v)).replace(/\*\*(.+?)\*\*/g, `<strong style="color:${C.text};font-weight:700">$1</strong>`);
const plain = (s: string, v: Record<string, string>) => fill(s, v).replace(/\*\*(.+?)\*\*/g, '$1');
const EMOJI = /^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s*/u;

export interface RenderCtx {
  /** the site's address, for links and images (no trailing slash); empty: relative (back-office preview) */
  site: string;
  /** a one-click link that turns this kind of email off (marketing emails) */
  unsubUrl?: string;
  /**
   * this send's id (Marketing → Emails results): the button goes through /api/email/c/<id> so the click is counted
   * before the player lands, and a 1-pixel image from /api/email/o/<id> counts the open
   */
  mailId?: string;
}
export interface Rendered {
  subject: string;
  preheader: string;
  html: string;
  text: string;
}

/** an email's content with staff changes applied */
export function emailContent(def: EmailDef, ov?: EmailOverride) {
  const pick = (k: (typeof EDITABLE)[number]) => (ov?.[k] !== undefined && String(ov[k]).trim() !== '' ? String(ov[k]) : (def[k] ?? ''));
  return { ...def, subject: pick('subject'), preheader: pick('preheader'), heading: pick('heading'), body: pick('body'), cta: pick('cta') };
}

const abs = (ctx: RenderCtx, path: string) => (/^https?:\/\//.test(path) ? path : `${ctx.site}/${path.replace(/^\/+/, '')}`);
const catWord: Record<MailCat, string> = { account: 'account', money: 'account', partner: 'partner', rewards: 'rewards and VIP', tours: 'tournament', boosts: 'supercharge', news: 'tips and news', social: 'chat mention' };

/** the finished email: subject, HTML (tables and inline styles, so every inbox shows it the same) and a plain-text copy */
export function renderEmail(defIn: EmailDef, vars: Record<string, string>, ctx: RenderCtx, ov?: EmailOverride): Rendered {
  const d = emailContent(defIn, ov);
  const v = { ...vars };
  const subject = plain(d.subject, v).replace(/\s+/g, ' ').trim();
  const pre = plain(d.preheader, v).replace(/\s+/g, ' ').trim();
  const heading = plain(d.heading, v);
  const heroPath = d.hero ? fill(d.hero, v) : '';
  const sticker = d.sticker ? plain(d.sticker, v) : '';
  const linkRaw = d.link === undefined ? undefined : fill(d.link, v);
  const dest = linkRaw === undefined ? '' : abs(ctx, linkRaw);
  // a tracked send: the button counts the click on the way through (only ever to our own site)
  const href = dest && ctx.mailId && ctx.site ? `${ctx.site}/api/email/c/${encodeURIComponent(ctx.mailId)}?u=${encodeURIComponent(dest)}` : dest;
  const pixel = ctx.mailId && ctx.site ? `<img src="${escHtml(`${ctx.site}/api/email/o/${encodeURIComponent(ctx.mailId)}.gif`)}" width="1" height="1" alt="" style="display:block;border:0;width:1px;height:1px;opacity:0;overflow:hidden">` : '';
  const cta = d.cta && filled(d.cta, v) ? plain(d.cta, v) : '';
  const settings = abs(ctx, 'settings');

  // body blocks: paragraphs, and runs of "- " lines as a list
  const blocks: ({ p: string } | { li: string[] })[] = [];
  for (const para of d.body.split(/\n\s*\n/)) {
    const lines = para.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    if (lines.every((l) => l.startsWith('- '))) {
      const li = lines.map((l) => l.slice(2)).filter((l) => filled(l, v));
      if (li.length) blocks.push({ li });
    } else if (filled(para, v)) blocks.push({ p: lines.join(' ') });
  }
  const rows = (d.rows ?? []).filter(([, val]) => filled(val, v));

  // ---- HTML
  const p = (s: string, mt = 0) => `<p style="margin:${mt}px 0 0;font:16px/1.6 ${FONT};color:${C.text2}">${tx(s)}</p>`;
  const bodyHtml = blocks
    .map((b, i) => {
      if ('p' in b) return p(inline(b.p, v), i ? 16 : 0);
      const items = b.li
        .map((l) => {
          const m = EMOJI.exec(l);
          const icon = m ? m[1]! : '•';
          const rest = m ? l.slice(m[0].length) : l;
          return `<tr><td width="44" valign="top" style="padding:0 14px 12px 0"><div style="width:40px;height:40px;line-height:40px;text-align:center;border-radius:10px;${keep(C.s2)};font-size:${m ? 20 : 18}px;color:${C.text2}">${m ? escHtml(icon) : tx(escHtml(icon))}</div></td><td valign="middle" style="padding:0 0 12px;font:15px/1.5 ${FONT};color:${C.text2}">${tx(inline(rest, v))}</td></tr>`;
        })
        .join('');
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:${i ? 20 : 0}px">${items}</table>`;
    })
    .join('');
  const codeHtml = d.code
    ? framed(
        `<div style="font:600 12px/1 ${FONT};color:${C.muted};letter-spacing:.4px">${tx('Your code')}</div>
        <div style="margin-top:12px;font:800 40px/1 'SF Mono',Menlo,Consolas,'Roboto Mono',monospace;letter-spacing:10px;color:${C.text}">${tx(escHtml(String(v.code ?? '').replace(/\s+/g, '')))}</div>
        ${d.codeNote ? `<div style="margin-top:12px;font:13px/1 ${FONT};color:${C.muted}">${tx(escHtml(d.codeNote))}</div>` : ''}`,
        C.bg, 14, '24px 16px', 'margin-top:24px',
      )
    : '';
  const rowsHtml = rows.length
    ? framed(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows
          .map(([k, val], i) => `${i ? `<tr><td colspan="2">${rule()}</td></tr>` : ''}<tr><td align="left" style="padding:14px 18px;font:14px/1.4 ${FONT};color:${C.muted}">${tx(escHtml(k))}</td><td align="right" style="padding:14px 18px;font:600 14px/1.4 ${FONT};color:${C.text}">${tx(inline(val, v))}</td></tr>`)
          .join('')}</table>`,
        C.bg, 14, '0', 'margin-top:24px',
      )
    : '';
  const ctaHtml =
    cta && linkRaw !== undefined
      ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:28px"><tr><td align="center" bgcolor="${C.cta}" style="border-radius:10px;${keep(C.cta)}"><a href="${escHtml(href)}" target="_blank" style="display:inline-block;padding:15px 30px;font:700 15px/1 ${FONT};color:#ffffff;text-decoration:none;border-radius:10px">${tx(escHtml(cta))}</a></td></tr></table>`
      : '';
  const noteHtml = d.note && filled(d.note, v) ? `${rule(24)}<p style="margin:0;padding-top:20px;font:13px/1.55 ${FONT};color:${C.muted}">${tx(inline(d.note, v))}</p>` : '';
  const stickerHtml = sticker
    ? `<span style="display:inline-block;padding:6px 11px;border-radius:999px;${keep('rgba(14,19,24,.72)')};border:1px solid rgba(240,242,244,.18);font:700 12px/1 ${FONT};color:${C.text}">${tx(escHtml(sticker))}</span>`
    : '';
  const head = heroPath
    ? // the lobby banner: art behind, words on its dark left side (inboxes without background images get the plain card colour)
      `<tr><td class="hero" background="${escHtml(abs(ctx, heroPath))}" bgcolor="${C.card}" valign="bottom" style="height:240px;padding:0;background-color:${C.card};background-image:url('${escHtml(abs(ctx, heroPath))}');background-size:cover;background-position:right center;border-radius:15px 15px 0 0">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="hero-in" style="padding:28px 32px">${stickerHtml}
          <h1 class="hero-h" style="margin:${sticker ? 14 : 0}px 0 0;max-width:280px;font:800 30px/1.15 ${FONT};color:#ffffff;letter-spacing:-.3px">${tx(escHtml(heading))}</h1>
        </td></tr></table></td></tr>`
    : `<tr><td style="padding:32px 32px 0">${stickerHtml}<h1 style="margin:${sticker ? 14 : 0}px 0 0;font:800 26px/1.2 ${FONT};color:${C.text};letter-spacing:-.2px">${tx(escHtml(heading))}</h1></td></tr>`;
  const optOut = ALWAYS_SENT.includes(d.cat)
    ? `You’re getting this because it’s about your Raw Casino ${catWord[d.cat]}.`
    : `You’re getting ${catWord[d.cat]} emails from Raw Casino. <a href="${escHtml(ctx.unsubUrl ?? settings)}" style="color:${C.text2};text-decoration:underline">Turn these off</a> or <a href="${escHtml(settings)}" style="color:${C.text2};text-decoration:underline">choose your emails</a>.`;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${escHtml(subject)}</title>
<style>body{margin:0;padding:0;background:${C.bg}}a{color:${C.text2}}u + .body .gs{background:#000;mix-blend-mode:screen}u + .body .gd{background:#000;mix-blend-mode:difference}@media (max-width:520px){.wrap{padding:16px 8px!important}.pad{padding:24px 20px!important}.hero{height:200px!important;background-position:72% center!important${heroPath ? `;background-image:linear-gradient(90deg,rgba(14,19,24,.92),rgba(14,19,24,.6) 55%,rgba(14,19,24,.05)),url('${escHtml(abs(ctx, heroPath))}')!important` : ''}}.hero-in{padding:22px 20px!important}.hero-h{font-size:25px!important;max-width:230px!important}}</style></head>
<body class="body" style="margin:0;padding:0;${keep(C.bg)}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.bg}">${escHtml(pre)}${'&#8204;&nbsp;'.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.bg}" style="${keep(C.bg)}"><tr><td class="wrap" align="center" style="padding:32px 12px;${keep(C.bg)}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td style="padding:0 4px 20px"><a href="${escHtml(abs(ctx, ''))}" target="_blank"><img src="${escHtml(abs(ctx, 'brand/raw-casino-logo.png'))}" width="78" height="48" alt="Raw Casino" style="display:block;border:0;width:78px;height:48px"></a></td></tr>
<tr><td bgcolor="${C.line}" style="padding:1px;${keep(C.line)};border-radius:16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.card}" style="${keep(C.card)};border-radius:15px">${head}
<tr><td class="pad" style="padding:${heroPath ? 28 : 16}px 32px 32px">${bodyHtml}${codeHtml}${rowsHtml}${ctaHtml}${noteHtml}</td></tr>
</table></td></tr>
<tr><td style="padding:24px 8px 0;font:12px/1.6 ${FONT};color:${C.muted}">${tx(`${optOut}<br><br>18+ only. Please play responsibly. <a href="${escHtml(abs(ctx, 'guides'))}" style="color:${C.text2};text-decoration:underline">Help and guides</a>`)}</td></tr>
</table></td></tr></table>${pixel}</body></html>`;

  // ---- text
  const t: string[] = [heading, ''];
  for (const b of blocks) {
    if ('p' in b) t.push(plain(b.p, v), '');
    else t.push(...b.li.map((l) => `• ${plain(l, v).replace(EMOJI, '')}`), '');
  }
  if (d.code) t.push(`Your code: ${String(v.code ?? '').replace(/\s+/g, '')}${d.codeNote ? ` (${d.codeNote.toLowerCase()})` : ''}`, '');
  for (const [k, val] of rows) t.push(`${k}: ${plain(val, v)}`);
  if (rows.length) t.push('');
  if (cta && linkRaw !== undefined) t.push(`${cta}: ${href}`, '');
  if (d.note && filled(d.note, v)) t.push(plain(d.note, v), '');
  t.push('—', ALWAYS_SENT.includes(d.cat) ? `Raw Casino · 18+ · Play responsibly` : `Turn these emails off: ${ctx.unsubUrl ?? settings}`);
  return { subject, preheader: pre, html, text: t.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n' };
}

/** "482913" → "482 913" (easier to read in the subject line) */
export const spacedCode = (c: string) => (c.length === 6 ? `${c.slice(0, 3)} ${c.slice(3)}` : c);
