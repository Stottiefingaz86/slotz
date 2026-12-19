/**
 * Help for the back office: what each page is for, a short guided tour of it, and a glossary of the words and numbers
 * staff meet. Shown from the ? button on every page, and all together in System → Help centre.
 *
 * A tour step points at an element by selector; a step whose element isn't on the page is skipped, so tours stay
 * right when a page shows less (an empty table, a permission the staff member doesn't have).
 */
export type TourStep = { sel: string; title: string; text: string };
export type HelpPage = { title: string; area: string; what: string; how?: string[]; tour?: TourStep[] };

const KPIS = (text: string): TourStep => ({ sel: '.kpis', title: 'The headline numbers', text });
const SEARCH: TourStep = { sel: '[data-gs]', title: 'Search anything', text: 'Press ⌘K (Ctrl K on Windows) on any page to find a player, a round, a payment or a page.' };
const HELPBTN: TourStep = { sel: '[data-help]', title: 'Help is always here', text: 'This button explains the page you’re on and can replay this tour. The Help centre (System → Help centre) has everything in one place.' };

export const HELP: Record<string, HelpPage> = {
  dashboard: {
    area: 'Overview', title: 'Snapshot',
    what: 'How the casino is doing today, against the same time yesterday: money played, what the casino won, deposits and players. It updates every few seconds.',
    how: ['Use the date filter at the top to look at another day or range.', 'A red box at the top means a win hasn’t been paid yet; it usually clears by itself.', 'Big wins and the latest rounds are listed underneath; click one to see it.'],
    tour: [KPIS('GGR is what the casino won (bets minus wins). NGR is GGR after bonuses. Each box compares with the previous period.'), { sel: '[data-filters]', title: 'Pick the dates', text: 'Change the period here; every number on the page follows.' }, SEARCH, HELPBTN],
  },
  alerts: {
    area: 'Overview', title: 'Alerts',
    what: 'Everything that needs a look, worked out from live data: unpaid wins, slow withdrawals, signs of money laundering, players who may be gambling too much, games paying more than their maths, sign-in attacks and server errors.',
    how: ['Red (Act now) first, then amber (Look today), then grey (for your information).', 'Open takes you to where you can act. Done hides it for the whole team; the audit log keeps who did it.', 'Alert rules sets every threshold, e.g. what counts as a big win.', 'Balance changes waiting for a second person appear at the top.'],
    tour: [KPIS('How many alerts are waiting, by how urgent they are.'), { sel: '.p3-tabs', title: 'Filter by area', text: 'Money, Players, Games, Security, System or Marketing.' }, { sel: '.al-list', title: 'Each alert', text: 'What happened, why it matters, and buttons to open it or mark it done.' }, { sel: '[data-al-rules]', title: 'Tune the rules', text: 'Set when each alert fires so you only hear about what matters.' }, { sel: '[data-ms]', title: 'Morning summary', text: 'Yesterday’s numbers. Switch on the email and it arrives each morning once an email provider is connected.' }],
  },
  live: {
    area: 'Overview', title: 'Live now',
    what: 'Everyone on the site this minute: who they are, which page or game they’re on, on what device, and how their visit is going.',
    how: ['Click a player to open their Player 360.', 'Message lets you send them an on-site message that pops up straight away.'],
  },
  gameperf: {
    area: 'Games', title: 'Games',
    what: 'How each game is doing: players, rounds, money played (turnover), what the casino won (GGR) and the real return to players (RTP). Below that, who can play each game.',
    how: ['A game’s RTP moves around day to day; over thousands of rounds it settles near its PAR sheet.', '“Who can play each game” lets you switch a game off, close it for maintenance, hide it in some countries, keep it for some VIP levels, or cap the biggest bet.'],
    tour: [KPIS('Totals across all games for the period.'), { sel: '[data-gp-chart]', title: 'Turnover by day', text: 'The top games day by day, so a game that suddenly drops stands out.' }, { sel: '[data-ga]', title: 'Who can play', text: 'Per game: on, off or maintenance; countries; VIP levels; biggest bet. Changes apply straight away.' }],
  },
  par: { area: 'Games', title: 'PAR sheets', what: 'The maths of every game: its expected return to players (RTP), how often it pays, the biggest win, and how far results swing. Download the spreadsheet for any game.' },
  retention: { area: 'Insights', title: 'Retention', what: 'Of the players who joined in a given week, how many came back the next day, after 7 days and after 30 days. Rising numbers mean the casino keeps players better.' },
  reports: { area: 'Overview', title: 'Daily reports', what: 'Day-by-day numbers per game and currency, with a CSV download for accounts.' },

  players: {
    area: 'Player 360', title: 'Players',
    what: 'Find any player by ID, username or email, and open everything about them: account, money, bets, rewards, security and notes.',
    how: ['Inside a player: Message, VIP level (VIP Match) and Account status are at the top; everything else is in the tabs.', 'Wallet lets you give or take money with a reason; large amounts need a second person to approve.', 'Security has unlock, password reset link, 2FA, sign out everywhere, and GDPR download or erase.'],
    tour: [{ sel: '[data-ps]', title: 'Search', text: 'Type an ID (like u-c80cb646), a username or an email.' }, SEARCH],
  },
  risk: {
    area: 'Player 360', title: 'Risk & safety',
    what: 'Players who need a look: big wins, accounts sharing a browser, ID checks waiting, accounts that are closed or self-excluded, and accounts locked after wrong passwords.',
    how: ['Every name opens the player.', 'Shared browsers can be a household; many new accounts on one browser claiming bonuses is not.'],
  },
  rounds: { area: 'Player 360', title: 'Bets', what: 'Every round played. Filter by player, game, time or result to answer “what happened to my bet?”. Each round shows its seeds so anyone can check it was fair.' },
  events: { area: 'Player 360', title: 'Activity', what: 'Everything players do as it happens: sign-ups, deposits, games opened, rounds, rewards and clicks, with charts by hour. Segments and the CRM read from this stream.' },
  chatsafety: { area: 'Player 360', title: 'Chat safety', what: 'Chat rules, player reports, blocked messages and mutes. Links, contact details, wallet addresses, scams and hate are blocked; swearing is bleeped. If a blocked message was fine, press “It’s fine” (the player’s strike is taken back) or “Always allow”.' },

  performance: {
    area: 'Insights', title: 'Performance',
    what: 'The whole business on one page: revenue (GGR and NGR), hold, turnover, money in and out, players, sign-ups and first deposits, each against the period before.',
    how: ['Hold is GGR as a share of everything wagered. Over time it should sit close to “Expected” (100% minus the games’ RTP).', 'Unit economics shows what each player is worth: per active player (ARPU), per paying player (ARPPU) and per depositor over their lifetime (LTV).', 'Health checks flag what needs a look in red: RTP running hot, bonuses above 35% of GGR, or a few players carrying most of the revenue.'],
    tour: [KPIS('Revenue and money first, players and growth below. Arrows compare with the period before.'), { sel: '[data-bi-hold]', title: 'Hold', text: 'Day by day against what the games are set to keep. Short spikes are normal; a long gap is worth a look.' }],
  },
  breakdown: {
    area: 'Insights', title: 'Breakdown',
    what: 'Every number split by VIP level, device, country, where players came from, or lifecycle stage: deposits (count, total, average size, per depositor), play (rounds, turnover, average and typical bet, biggest bet, games per player), revenue (GGR, hold, per player and per depositor) and happiness (chat mood, NPS).',
    how: ['Pick the split on the left and the view on the right. Hover a column name to see how it’s worked out.', 'Average bet is pulled up by a few big bets; Typical bet (the median) shows what most bets look like.', 'Every figure is added up from the real-money rounds and completed payments themselves, refreshed every minute. Test accounts are left out.'],
  },
  cx: {
    area: 'Insights', title: 'Player experience',
    what: 'Are players happy, and what do they do? Happiness (0–100) combines NPS and satisfaction from surveys with the mood of what players say in chat. Below it: scores by VIP level, how players play, when they play and their favourite games.',
    how: ['Chat mood: every message gets a mood as it’s sent, and a topic when it’s about payments, games, bonuses, support or the site working. Unhappy players are listed with a Gift button.', 'Surveys: build one from a template or from scratch, aim it at a segment, add an optional cash thank-you, then Send. Players see it in the lobby one question at a time.', 'NPS runs from −100 to +100; above +30 is good. Satisfied is the share of 1–5 ratings that are 4 or 5.'],
  },
  audience: {
    area: 'Insights', title: 'Audience',
    what: 'Who your players are and what they do: where they are (country, region, town), what they use, what they play and for how long, where their time on the site goes, how often they come back and where visits end.',
    how: ['Location comes from the network players connect through (a VPN shows where the VPN is). Towns and regions are recorded from players’ visits from now on.', 'Time on site counts while the page is open and in view; a background tab stops counting after 3 minutes.', 'Came back: players who played a game on two or more days in the period.'],
  },
  bidevices: {
    area: 'Insights', title: 'Devices',
    what: 'What players use: phone, computer or tablet, the operating system and the browser, with deposits and value for each.',
    how: ['The device comes from each player’s latest sign-in.', '“Value” is the group’s net revenue, all time; “Deposits” is money deposited in the period.'],
    tour: [KPIS('How your active players split by device.')],
  },
  bigeo: {
    area: 'Insights', title: 'Countries',
    what: 'Where active players are, how many are new, how many deposited and what they’re worth, by country.',
    how: ['Download CSV gives every country for a spreadsheet.', 'To stop serving a country, use System → Site status.'],
    tour: [KPIS('Your biggest markets by players and by deposits.')],
  },
  finance: {
    area: 'Money', title: 'Profit & loss',
    what: 'What the casino really made: money played, minus what players won (GGR), minus bonuses (NGR), minus payment fees, gives profit. Also what you owe players right now.',
    how: ['“What you owe players” is what you’d need on hand if everyone cashed out today: balances, withdrawals waiting and prizes not collected.', 'Fees and budget sets card and crypto fees and a monthly bonus budget.'],
    tour: [KPIS('Profit, GGR, what you owe and the bonus budget at a glance.'), { sel: '.pl-tbl', title: 'From bets to profit', text: 'Each line takes you one step from money played to what the casino keeps.' }],
  },
  withdrawals: {
    area: 'Money', title: 'Withdrawals',
    what: 'Withdrawals players asked for. The money leaves their balance straight away and waits here. Approve to send it, or reject with a reason and it goes back to their balance.',
    how: ['Amber notes say what to check first, e.g. “Played less than their last deposit” (money in and straight out).', 'From the set amount, two different people must approve.', 'Players can cancel until someone approves.'],
    tour: [KPIS('Waiting, with something to check, needing a second approval, and sent today.'), { sel: '.p3-tabs', title: 'Queues', text: 'To review, needs a second approval, and everything decided.' }, { sel: '[data-wrules]', title: 'Rules', text: 'Two-approval amount, smallest withdrawal, fees and the bonus budget.' }],
  },
  deposits: { area: 'Money', title: 'Deposits', what: 'Every deposit, with its method and how many network confirmations it has. A crypto deposit lands in the balance once the network confirms it enough times; a card once the bank approves.' },
  bonuscost: { area: 'Money', title: 'Bonus cost', what: 'What bonuses cost the casino: cash bonuses as players claim them, and free spins at what they paid out, measured against GGR.' },

  hero: { area: 'Content', title: 'Home hero', what: 'The first thing visitors see on Home. Click the words to change them, and the picture to choose another from the media library.' },
  content: { area: 'Content', title: 'Lobby layout', what: 'The banners on Home and Casino and the Casino carousels. Each carousel shows as it looks in the lobby. Pick a style (Standard, Top 10, Big tiles); hand-picked carousels are reordered by dragging tiles.' },
  footer: { area: 'Content', title: 'Footer', what: 'The footer as players see it. Click words to change them; click a link to choose where it goes; drag links to reorder or move them between columns.' },
  seo: { area: 'Content', title: 'SEO & guides', what: 'Page titles and descriptions for search engines, and the guides (help articles, terms, privacy) players can read.' },
  media: { area: 'Content', title: 'Media', what: 'Every picture the casino has: each game’s art and the promotion banners. Pickers across the back office choose from here.' },
  branding: { area: 'Content', title: 'Branding', what: 'The logo, name and colours used across the lobby and the back office.' },

  churn: {
    area: 'Marketing', title: 'Churn & win-back',
    what: 'Every player with an account sorted into a stage: new, active, churning, lapsed, dormant or never deposited. Churning means quiet for much longer than usual for that player, so a daily player quiet for 4 days counts and a weekly player doesn’t.',
    how: ['Revenue at risk is what churning and lapsed players were worth to you each month.', 'Each stage has a ready campaign. Set up makes a segment for the stage and opens the campaign so you can change it before it starts.', 'The table lists the most valuable depositors slipping away. Gift one directly, or open their Player 360.'],
  },
  campaigns: {
    area: 'Marketing', title: 'Campaigns',
    what: 'Rewards aimed at a segment: a bonus on a 1st, 2nd or 3rd deposit, a win-back for players quiet for a set number of days, or a one-off gift sent now. Each player gets a campaign once.',
    how: ['Cash goes on the balance as a bonus and counts in Bonus cost; free spins appear in the game.', 'Send now campaigns wait until you press Send.', 'Results shows how many played or deposited after getting it.'],
  },
  segments: {
    area: 'Marketing', title: 'Segments',
    what: 'Saved groups of players built from rules (VIP level, country, deposits, days quiet, stage and more). Their players change by themselves as players change.',
    how: ['The count updates as you build the rules.', 'Campaigns and gifts are aimed at a segment.', 'A segment can’t be deleted while a running campaign uses it.'],
  },
  promos: {
    area: 'Marketing', title: 'Promotions & VIP',
    what: 'What the casino pays players and when: the welcome offer, rewards, VIP levels (lifetime wager to reach each tier, rakeback and level-up bonus), the Daily Race, chat rain and Refer-a-Friend.',
    how: ['Open a section to change it; the line under its name shows what it’s set to now.', 'The Rewards section lists every reward in the players’ Rewards drawer and where each is set.', 'A welcome offer on a slot gives free spins; on Roulette, Plinko, Dice, Wheel or a scratch card it gives free bets.'],
  },
  tournaments: { area: 'Marketing', title: 'Tournaments', what: 'Tournaments run by themselves on a timetable. Add, change or remove them here: free or paid entry, guaranteed pool, games, how often and how long. Banners show only what’s really open.' },
  affiliates: { area: 'Marketing', title: 'Affiliates', what: 'Partners who send you players. Each gets a link; anyone who signs up through it is theirs. Commission is a share of what their players make the casino after bonuses (NGR), a fixed amount per first deposit, or both.' },
  freespins: { area: 'Marketing', title: 'Free spins', what: 'Free spins given to players: campaigns, how many were played and what they paid out.' },
  packs: { area: 'Marketing', title: 'Booster packs', what: 'Packs players buy for a mix of prizes. Edit what’s inside each pack; its return to players (RTP) updates as you go.' },
  rain: { area: 'Marketing', title: 'Chat rain', what: 'Money dropped into chat for active players. Every draw is listed with its winners and fair seed; start one now from here.' },

  sitestatus: { area: 'System', title: 'Site status', what: 'Close the casino for maintenance (now or at a set time), show a notice across the top of every page, block countries you don’t serve, and ask everyone to accept new terms.' },
  health: { area: 'System', title: 'Site health', what: 'Hour by hour: players, bets, sign-ins, deposits and GGR, plus the server’s requests, errors and response time once it’s hosted. Peaks and dips show at a glance.' },
  security: { area: 'System', title: 'Security', what: 'Who can sign in to the back office and from where: 2-step for staff, account lockout, attack blocking, robot check, allowed networks, idle sign-out, who’s signed in now, and every staff sign-in.' },
  rgs: { area: 'System', title: 'Game server jobs', what: 'The background jobs that keep the games running: retrying unpaid wins, finishing interrupted rounds, reconciling, and more. Each shows when it last ran and what it did.' },
  team: { area: 'System', title: 'Team & settings', what: 'Staff and their roles. Owner: everything. Admin: everything but the team. Finance: money. Marketing: promotions, tournaments, affiliates and content. Risk and Support: players. Viewer: read only.' },
  audit: { area: 'System', title: 'Audit log', what: 'Every change anyone made, who made it and when. Entries are chained so they can’t be quietly edited.' },
  help: { area: 'System', title: 'Help centre', what: 'Every page explained, and the words and numbers you’ll meet.' },
};

export const GLOSSARY: [string, string][] = [
  ['GGR', 'Gross gaming revenue: what players bet minus what they won. The casino’s win before costs.'],
  ['NGR', 'Net gaming revenue: GGR minus bonuses. What the casino really made from play.'],
  ['Profit', 'NGR minus payment fees (and game costs, none for our own games).'],
  ['Turnover / wagered', 'The total of all bets.'],
  ['RTP', 'Return to player: the share of money bet that a game pays back over time. 96% RTP means the casino keeps 4% on average.'],
  ['Hold', 'The share of money bet the casino actually kept in a period: GGR ÷ turnover.'],
  ['PAR sheet', 'A game’s maths on paper: its RTP, how often it pays and how much results swing.'],
  ['FTD', 'First-time deposit: a player’s first deposit.'],
  ['Rakeback', 'A share of every bet given back to the player, bigger at higher VIP tiers.'],
  ['VIP Match', 'Placing a player at a VIP level they earned at another casino.'],
  ['Free spins / free bets', 'Spins on a slot, or bets on an Original, that the casino pays for. Wins go to the balance.'],
  ['Freeroll', 'A tournament that’s free to enter.'],
  ['CPA', 'Cost per acquisition: a fixed amount paid to an affiliate for each new depositing player.'],
  ['Revenue share', 'A share of the NGR an affiliate’s players make, paid to the affiliate.'],
  ['KYC', 'Know your customer: checking a player’s ID before paying out.'],
  ['AML', 'Anti-money-laundering: spotting money passed through the casino to hide where it came from (big deposits, deposits just under a limit, money in and straight out).'],
  ['Responsible gambling', 'Spotting players who may be losing control (big losses, fast repeat deposits) and offering help or limits.'],
  ['Self-exclusion', 'A player choosing to be locked out for a period. It can’t be lifted early.'],
  ['Provably fair', 'Each round comes from seeds whose fingerprint is shown before play, so anyone can check afterwards that it wasn’t changed.'],
  ['Liability / what you owe', 'All money players could withdraw today: balances, withdrawals waiting and uncollected prizes.'],
  ['Second approval', 'For risky actions (large balance changes, large withdrawals) a second staff member must approve.'],
];

/** run a guided tour: a highlight on each element in turn with a short note; Esc or Done ends it */
export function runTour(steps: TourStep[], onEnd?: () => void) {
  const live = steps.filter((s) => document.querySelector(s.sel));
  if (!live.length) return false;
  let i = 0;
  const veil = document.createElement('div');
  veil.className = 'tour-veil';
  const ring = document.createElement('div');
  ring.className = 'tour-ring';
  const tip = document.createElement('div');
  tip.className = 'tour-tip';
  tip.setAttribute('role', 'dialog');
  document.body.append(veil, ring, tip);
  const end = () => {
    veil.remove();
    ring.remove();
    tip.remove();
    removeEventListener('keydown', key);
    removeEventListener('resize', place);
    onEnd?.();
  };
  const place = () => {
    const s = live[i]!;
    const el = document.querySelector<HTMLElement>(s.sel);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const pad = 6;
    Object.assign(ring.style, { top: `${r.top - pad}px`, left: `${r.left - pad}px`, width: `${r.width + pad * 2}px`, height: `${Math.min(r.height, innerHeight - 40) + pad * 2}px` });
    const below = r.bottom + 180 < innerHeight;
    const left = Math.max(12, Math.min(r.left, innerWidth - 352));
    Object.assign(tip.style, { left: `${left}px`, top: below ? `${Math.min(r.bottom + 14, innerHeight - 190)}px` : `${Math.max(12, r.top - 14 - tip.offsetHeight)}px` });
  };
  const show = () => {
    const s = live[i]!;
    const el = document.querySelector<HTMLElement>(s.sel)!;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    tip.innerHTML = `<span class="tour-n">${i + 1} of ${live.length}</span><b>${s.title}</b><p>${s.text}</p>
      <div class="tour-btns"><button class="btn ghost sm" data-tour-x>${i === live.length - 1 ? 'Close' : 'Skip'}</button>${i ? '<button class="btn ghost sm" data-tour-b>Back</button>' : ''}<button class="btn gold sm" data-tour-n>${i === live.length - 1 ? 'Done' : 'Next'}</button></div>`;
    tip.querySelector('[data-tour-x]')!.addEventListener('click', end);
    tip.querySelector('[data-tour-b]')?.addEventListener('click', () => ((i -= 1), show()));
    tip.querySelector('[data-tour-n]')!.addEventListener('click', () => (i === live.length - 1 ? end() : ((i += 1), show())));
    setTimeout(place, 260);
    place();
    (tip.querySelector('[data-tour-n]') as HTMLElement).focus();
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') end();
    else if (e.key === 'ArrowRight' && i < live.length - 1) (i += 1), show();
    else if (e.key === 'ArrowLeft' && i > 0) (i -= 1), show();
  };
  addEventListener('keydown', key);
  addEventListener('resize', place);
  veil.addEventListener('click', end);
  show();
  return true;
}
