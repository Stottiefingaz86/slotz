# 10. Chat

## How it works

- **Transport:** polling, not a socket. The side panel (`apps/web/src/panel.ts`) calls `lobby.chatFeed` every **3 s**
  while the chat is open and on screen, every **20 s** otherwise (tab visible), and not at all in a hidden tab. Each
  call asks for lines after the last one it has (`since`); the first call gets the latest **60**.
- **Storage:** every line is a `chatLines` record (operator, room, time, player, shown name, VIP tier, text, and for
  shared cards `bet`, `win` or `level`). Lines aren't deleted; staff can take one down.
- **Rooms** (`CHAT_ROOMS`): `en` (English) and `es` (Spanish) for everyone, `vip` from Platinum, `hr` (high rollers)
  from Diamond. The tier is read from the player's profile on every post.
- **Who's online:** the count comes from who has polled lately, kept in the server's memory (`chatSeen`), so it is per
  server process and starts at zero after a restart.

## Posting a message (`chatPost`)

1. Signed-in account (`ACCOUNT_ONLY`); rate limit 1 per second, burst 5, per address (server), and the chat rules
   below per player.
2. Who may chat (`settings.promos.chat`): chat on; confirmed email needed (`needVerified`, on); wager needed
   (`needWager`, off); not muted by staff; VIP tier for the room.
3. The words go through `chat.ts` (the same rules run in the browser first, for instant feedback):
   1. clean up: invisible characters, look-alike letters, shouting, character spam;
   2. spam limits: one message every 2 s, at most 6 in 20 s (settings), no repeats, few mentions, 160 characters;
   3. blocked outright: hate speech, threats and self-harm baiting, links, contact details, crypto addresses and the
      usual scam lines ("DM me", "double your crypto", "send your seed phrase", fake support);
   4. swearing is bleeped, not blocked;
   5. each blocked message is a strike; two in a day bring a mute that grows (1 min → 5 min → 1 h → 24 h).
   Staff can add blocked, bleeped and allowed words.
4. Stored under the lock `chat:<operator>:<player>`; @mentions (up to 3) each get a bell note and, at most every 30
   minutes, an email.

## Sharing to chat

Players can share a sports bet (`chatShareBet`), a casino win (`chatShareWin`, the card is built from the round
itself) or their VIP level (`chatShareLevel`, the level they're really at). Shares are stored as chat lines, so
everyone in the room sees them and they're still there after a refresh. A short gap between shares is enforced
(`shareAt`, in memory).

## Money in chat

Player rain and tips (`chatSpend`, `chatRain`, `sendTip`), the free house rain and the Rain Pot all show in the room.
Rules in [Wallets](05-wallets-and-payments.md#player-to-player-money) and [Rewards](08-rewards-and-promotions.md).

## Safety (back office: Player 360 → Chat safety)

| Tool | What it does |
|---|---|
| Reports | players report a message (`chatReport`, rate-limited); staff see them with the message and the player |
| Blocked messages | everything the filter stopped this week, with the reason |
| Mutes | mute a player for a while (`chatMutePlayer`; 0 lifts it) |
| Take down | `chatDelete`: gone for everyone |
| Allow | a blocked message was fine: the strike is taken back, and with "always" the same text goes through from now on |

Chat lines also feed the player-experience mood score (`sentiment.ts`, see [CRM](12-crm-players-and-risk.md)).

## Scaling notes

- Polling every 3 s per open chat is the main steady load on the API after games: 1,000 players with chat open is about
  330 requests a second. Server-sent events or a WebSocket service with a pub/sub fan-out would replace it.
- `chatFeed` filters by operator (indexed) and room (inside the JSON), newest first. An index on
  `("operatorId", (doc->>'room'), sk)` keeps quiet rooms fast as the table grows; old lines could be archived.
- The online count and the share gap are in one process's memory.
