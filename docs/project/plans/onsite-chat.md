# Onsite Chat: what the demo has, what needs the chat server

Source: Chris's Onsite Chat PRD (Feb 2026, v1.0). Casino only (no Sports room, no bet slip). Built 17 Dec 2026 as the right-hand panel (header panel button → Chat / For You; phones: side menu rows).

## In the demo now
- **Rooms by language:** English, Español, Português, Deutsch, Türkçe.
- **Messages:** VIP medal badge, replies, @mentions (yours highlighted) and an emoji picker.
- **Message rules:** 160-character limit with counter, links stripped, basic profanity mask, one message per 2 s.
- **Chat furniture:** online count, rules sheet, and "Chat paused due to scroll" with a new-message count.
- **Rain drop:** the platform runs one every 15 min ($50 on 40 seats). Joining is open for 60 s. Each share is 60–140% of a seat, worked out on the platform, once per player per drop.
- **Make it rain:** $1–$1,000 from your own balance, split between 5/10/20/50 players. The debit goes through the platform (`chatSpend`).
- **Tips:** from a player's profile (presets $5–$100 or custom, optional 50-character note). Debited through the platform.
- **Profiles:** badge, tier, and Send tip / Mention / Block / Report.
- **Big-win sharing:**
  - While any game is open, a round of 10× or more raises a "Big win!" toast with a Share to chat button. It works for every game; no game changes were needed.
  - My Bets rows of 2× or more have a Share button.
  - A shared win shows as a card in chat with a Play button.
- **For You:**
  - Today's mission.
  - Jump back in (recent games).
  - Picks based on the kind of game you play most.
  - Links to VIP, Refer-A-Friend and Promotions.

## Simulated until the server exists (marked "Preview" in the chat header)
Other players, their messages, shared wins, the online count and Make it rain recipients are generated in the browser.

## Needs the chat server (PRD phases 1–3)
- WebSocket service, message history (last 100), real online count.
- Moderation: ban, mute, shadow ban, delete, report queue, 10k-word filter, spam detection, audit log.
- Rain control centre (admin config, schedule, manual trigger, history).
- Real tip transfers to other players' wallets.
- Reactions.
- Mention notifications.
- Moderator dashboard in the back office.
