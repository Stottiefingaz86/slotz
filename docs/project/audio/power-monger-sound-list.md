# Power Monger: sound list

Goal: as punchy as Wheel of Power. Every moment that moves gets a sound, the tension builds as skulls land, and the wheel feature has its own music.

Format: MP3, 44.1 kHz. One-shots start on the first sample (no silence at the front) and end tight. Loops are seamless with no gap at the loop point. Music around -18 LUFS, effects louder (around -12 to -14 LUFS), peaks under -1 dB.

★ = must-have. These 15 give most of the excitement. The rest is polish.

## Music and ambience
| File | What | Length |
|---|---|---|
| ★ music_base.mp3 | Base game loop: epic hybrid orchestral, storm mood, mid tempo, not tiring on repeat | 60–120 s loop |
| ★ music_feature.mp3 | Wheel feature loop: same key, faster, big drums, more urgency | 30–60 s loop |
| amb_storm.mp3 | Rain and distant rumbles under the music | 30–60 s loop |
| music_bigwin.mp3 | Celebration loop under the big-win screen | 10–20 s loop |

## Base game
| File | When | Notes |
|---|---|---|
| ★ spin_start.mp3 | Spin pressed, reels launch | Short whoosh with a little electric zap |
| reel_spin_loop.mp3 | While reels spin | Quiet roll, sits under the music |
| reel_stop.mp3 | Each reel stops | ✅ have it |
| ★ skull_land_1.mp3, skull_land_2.mp3, skull_land_3.mp3 | 1st, 2nd, 3rd skull lands | Metal hit and crackle, each one bigger and higher than the last |
| ★ anticipation.mp3 | Skulls landed and the last reel is still spinning | Rising tension, 2–3 s, cut off when the reel stops |
| ★ line_win.mp3 | Lightning runs along a winning line | Electric crackle sweep, 0.5–1 s |
| line_win_big.mp3 | Line of King, Warlord or Knight | Bigger version with a thunder tail |
| ★ coin_fly.mp3 | Coins fly into the win box | Light swoosh with coin shimmer |
| coin_land_1.mp3 … coin_land_3.mp3 | Coins hit the win box | Clinks, 3 variants so it never repeats |
| ★ count_loop.mp3 | Win amount rolling up | Fast ticking loop |
| count_end.mp3 | Roll-up finishes | Bright ding |
| thunder_1.mp3 … thunder_3.mp3 | Background lightning strikes | Deep rolls, 3 variants |
| symbol_shine.mp3 | Idle light sweep on the King | Very soft shimmer, optional |

## Wheel feature
| File | When | Notes |
|---|---|---|
| ★ bolt_to_wheel.mp3 | Skull fires a bolt at the wheel | Electric arc |
| ★ wheel_strain.mp3 | Wheel pushes out but not enough power | Stone grind, creak, sinks back |
| ★ feature_trigger.mp3 | Enough power: feature starts | Big stinger, thunder crack and choir hit |
| wheel_open.mp3 | Wheel slides out and slams against the frame | Heavy stone and metal impact |
| meter_slam.mp3 | Power bar bangs into the frame | Metal slam |
| ★ meter_fill.mp3 | Each power slot lights up | One clean note; the engine raises the pitch each step |
| ★ tier_up.mp3 | Bar reaches Lightning or Tempest | Riser into a hit, 1.5–2 s |
| wheel_upgrade.mp3 | Wheel changes to the next tier's colours | Magic whoosh with shimmer |
| ★ wheel_tick.mp3 | Each peg passing the ticker | Single short click; the engine fires it per peg, so it slows naturally |
| wheel_stop.mp3 | Wheel lands | Heavy clunk |
| ★ prize_reveal.mp3 | Multiplier shown | Stinger, bigger for bigger prizes if possible (prize_small / prize_big) |
| multiplier_slam.mp3 | Multiplier applied to the win | Punchy impact |
| feature_end.mp3 | Feature over, total shown | Resolving stinger, 2–3 s |

## Big win
| File | When | Notes |
|---|---|---|
| ★ bigwin_start.mp3 | Big win screen opens | Huge hit and thunder |
| tier_megawin.mp3 | Steps up to Mega Win | Riser and hit |
| tier_epicwin.mp3 | Steps up to Epic Win (and above) | Bigger riser and hit |
| coin_shower.mp3 | Coins bursting from the King's fists | Coin rain loop |
| bigwin_end.mp3 | Final amount lands | Final slam with a ring-out |

## Voice (optional, adds a lot)
Deep, epic male voice: "Big win!", "Mega win!", "Epic win!", "Power up!", "Lightning!", "Tempest!", "Feature!".
One file each, e.g. vo_bigwin.mp3.

## Interface
ui_click.mp3 (any button), bet_up.mp3 / bet_down.mp3, buy_open.mp3, buy_confirm.mp3, toggle_on.mp3 (turbo/auto). All very short and soft.

## Engine status
Already has slots for: click, spin start, reel stop, skull land, coin land, line win, zap, big win, feature trigger/end, thunder, count tick, collect.
Needs new hooks (added as the files arrive): music loops and storm ambience, anticipation, skull land 1–3, coin fly, count end, wheel strain, wheel open, meter slam, meter fill (pitched), tier up, wheel upgrade, wheel tick per peg, wheel stop, prize reveal, multiplier slam, big win tiers, coin shower, voice lines, interface sounds.
