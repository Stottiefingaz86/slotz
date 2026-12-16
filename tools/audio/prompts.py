"""
Every sound the games need, as ElevenLabs Sound Effects prompts.
    python3 tools/audio/prompts.py   -> tools/audio/sound-prompts.md and tools/audio/sound-prompts.json
Each entry: (file, when, seconds, loop, star, prompt[, keep]) where keep = how many of the 4 takes to save (_1, _2 ...).
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent

# words added to every one-shot so takes come back clean and tight
CLEAN = 'Isolated, clean studio recording, no background noise, starts instantly with no silence at the front.'

GAMES = [
    {
        'id': 'shared', 'name': 'Lobby, menus and packs', 'folder': 'shared',
        'mood': 'Premium crypto casino. Soft, glassy, modern. Quiet enough to hear a hundred times.',
        'items': [
            ('ui_click.mp3', 'Any button', 0.3, False, True, 'A soft, short user-interface click for a premium casino app: a muted glassy tap with a tiny bright tick on top, very dry and tight.'),
            ('ui_toggle.mp3', 'Switches (sound, turbo, auto)', 0.3, False, False, 'A small soft toggle switch flick: a crisp plastic snap with a tiny airy click, very short and dry.'),
            ('bet_up.mp3', 'Bet raised', 0.4, False, True, 'A short soft rising blip with a single light casino chip clink on top, cheerful and tiny.'),
            ('bet_down.mp3', 'Bet lowered', 0.4, False, False, 'A short soft falling blip with a single muted casino chip tap, gentle and tiny.'),
            ('panel_open.mp3', 'Menu, sheet or modal opens', 0.5, False, False, 'A soft airy whoosh that opens upward with a faint glassy shimmer at the end, short and smooth.'),
            ('panel_close.mp3', 'Menu, sheet or modal closes', 0.4, False, False, 'A soft airy whoosh that closes downward, shorter and duller than an opening whoosh, ends with a tiny soft tap.'),
            ('error.mp3', 'Not enough balance, refused action', 0.4, False, False, 'A gentle low double thud, muted and soft, like a polite no, not harsh or buzzy.'),
            ('balance_win.mp3', 'Win added to the balance in the lobby', 0.8, False, True, 'A bright short coin chime: two quick clean coin clinks rising into a soft sparkle, satisfying and light.'),
            ('pack_crinkle.mp3', 'Pack picked up or dragged', 0.6, False, False, 'Handling a sealed metallic foil snack pouch: a short crisp crinkle of thin foil plastic, close up.'),
            ('pack_tear.mp3', 'Pack torn open', 1.2, False, True, 'Tearing open a sealed metallic foil trading-card pack along the top seal: one confident crisp rip of foil plastic with a crinkle at the end, close up.'),
            ('pack_reel_start.mp3', 'Prize reel launches', 1.2, False, True, 'A fast airy whoosh that launches forward with a low soft swell underneath, like cards flung down a long table, modern and clean.'),
            ('pack_reel_tick.mp3', 'Each card passing the brackets', 0.1, False, True, 'One single crisp short tick, like a plastic card flicking past a pointer, very short, dry and bright.', 3),
            ('pack_reel_tension.mp3', 'Under the slow crawl at the end', 4, False, False, 'A soft rising tension swell, airy synth and quiet strings climbing slowly in pitch, building suspense, ends abruptly at its peak.'),
            ('pack_land.mp3', 'Reel stops on the prize', 0.8, False, True, 'A soft solid thump with a short bright shimmer after it, like a card locking into place under a spotlight.'),
            ('prize_common.mp3', 'Common prize shown', 1.2, False, True, 'A short pleasant reveal chime: two soft bell notes rising, light and friendly, small reward.'),
            ('prize_rare.mp3', 'Rare prize shown', 1.6, False, True, 'A bright reveal sting: a quick upward harp glissando into a clear bell chord with sparkle, a nice reward.'),
            ('prize_epic.mp3', 'Epic prize shown', 2.2, False, True, 'An exciting reveal sting: a whoosh into a bright synth and bell chord with shimmering sparkles and a soft bass hit, a big reward.'),
            ('prize_legendary.mp3', 'Legendary prize shown', 3.5, False, True, 'A huge triumphant reveal: a deep cinematic boom, then a soaring choir and brass chord with glittering chimes and a long sparkle tail, a jackpot moment.'),
        ],
    },
    {
        'id': 'thunder-wheel', 'name': 'Power Monger', 'folder': 'thunder-wheel',
        'mood': 'Storm king. Epic hybrid orchestral, D minor, about 90 BPM. Electricity, thunder, stone and iron.',
        'items': [
            ('music_base.mp3', 'Base game, always', 30, True, True, 'Instrumental music loop: epic hybrid orchestral in D minor at 90 BPM, steady low strings ostinato, soft taiko pulse, distant choir pads and a light electric synth texture, stormy and heroic but calm enough to play for hours, no melody that gets tiring.'),
            ('music_feature.mp3', 'Wheel feature', 30, True, True, 'Instrumental music loop: urgent epic orchestral in D minor at 120 BPM, driving taiko and big drums, fast strings, brass stabs and crackling electric synth, intense and exciting.'),
            ('music_bigwin.mp3', 'Under the big-win screen', 15, True, False, 'Instrumental music loop: triumphant orchestral celebration in D major at 120 BPM, bright brass fanfare figures, choir, timpani rolls and sparkling bells, victorious.'),
            ('amb_storm.mp3', 'Under the music', 30, True, False, 'Seamless ambience loop: steady rain on stone with soft wind and occasional very distant thunder rumbles, no music.'),
            ('spin_start.mp3', 'Spin pressed', 0.6, False, True, 'A short punchy whoosh with a quick electric zap at the start, like a lightning-charged blade swing.'),
            ('reel_spin_loop.mp3', 'While reels spin', 3, True, False, 'Seamless loop of a soft fast mechanical rolling whirr, like heavy stone reels spinning smoothly, quiet and even.'),
            ('skull_land_1.mp3', 'First skull lands', 0.9, False, True, 'A heavy metal skull slamming down onto stone with a short electric crackle, powerful but restrained.'),
            ('skull_land_2.mp3', 'Second skull lands', 1.0, False, True, 'A heavy metal slam onto stone with a stronger electric crackle and a rising tone, more intense than a single hit.'),
            ('skull_land_3.mp3', 'Third skull lands', 1.3, False, True, 'A huge metal slam onto stone with a loud lightning crack and a high rising electric whine, the most intense of the three.'),
            ('anticipation.mp3', 'Waiting on the last reel', 3, False, True, 'A rising tension build: crackling electricity, a low rumble and a choir swelling upward in pitch, suspenseful, ends at its peak.'),
            ('line_win.mp3', 'Winning line', 0.9, False, True, 'A fast electric crackle sweeping left to right, like lightning running along a wire, bright and satisfying.'),
            ('line_win_big.mp3', 'Line of King, Warlord or Knight', 1.6, False, False, 'A big electric crackle sweep into a sharp thunder crack with a short rumbling tail.'),
            ('coin_fly.mp3', 'Coins fly into the win box', 0.7, False, True, 'A light swoosh with bright coin shimmer, like a handful of gold coins flying through the air.'),
            ('coin_land.mp3', 'Coin hits the win box', 0.3, False, False, 'A single gold coin landing on a pile of coins: one bright clink.', 3),
            ('count_loop.mp3', 'Win rolling up', 2, True, True, 'Seamless loop of fast rhythmic coin ticking, like a casino counter rolling up money, bright and even.'),
            ('count_end.mp3', 'Roll-up finishes', 0.8, False, True, 'A bright single ding with a soft coin sparkle, clean and final.'),
            ('thunder.mp3', 'Background lightning strike', 4, False, False, 'A deep rolling thunder clap in the distance, a sharp crack then a long low rumble.', 3),
            ('bolt_to_wheel.mp3', 'Skull fires a bolt at the wheel', 0.8, False, True, 'A sharp electric arc zap travelling fast through the air, crackling and bright.'),
            ('wheel_strain.mp3', 'Not enough power', 1.6, False, True, 'A huge ancient stone wheel grinding and creaking as it is pushed outward, straining, then sinking back with a heavy settle.'),
            ('feature_trigger.mp3', 'Feature starts', 3, False, True, 'A massive cinematic stinger: a thunder crack, a deep boom and a choir hit together, epic and powerful, short ring-out.'),
            ('wheel_open.mp3', 'Wheel slides out', 1.5, False, False, 'A heavy stone and iron mechanism sliding out fast and slamming into place with a metallic clang.'),
            ('meter_fill.mp3', 'Each power slot lights', 0.5, False, True, 'One clean bright electric pluck note, short and musical, with a tiny crackle.'),
            ('tier_up.mp3', 'Bar reaches Lightning or Tempest', 2, False, True, 'A fast rising electric riser into a big impact hit with thunder, powerful and short.'),
            ('wheel_tick.mp3', 'Each peg passing the ticker', 0.12, False, True, 'One single short hard click of a wooden and metal ratchet peg flicking past a pointer, dry and crisp.', 3),
            ('wheel_stop.mp3', 'Wheel lands', 0.8, False, False, 'A heavy solid clunk of a big stone wheel locking into place.'),
            ('prize_small.mp3', 'Small multiplier shown', 1.5, False, True, 'A short bright orchestral sting with bells, a pleasing reward.'),
            ('prize_big.mp3', 'Big multiplier shown', 2.5, False, True, 'A big triumphant orchestral sting with brass, choir and a thunder crack, a huge reward.'),
            ('multiplier_slam.mp3', 'Multiplier applied', 0.8, False, False, 'A punchy heavy impact hit with an electric zap tail.'),
            ('feature_end.mp3', 'Feature over', 3, False, False, 'A resolving orchestral stinger in D major with a soft choir and a gentle thunder fade, satisfying and conclusive.'),
            ('bigwin_start.mp3', 'Big win screen opens', 2.5, False, True, 'A huge cinematic hit with a thunder crack and a bright brass blast, the start of a celebration.'),
            ('tier_mega.mp3', 'Steps up to Mega Win', 2, False, False, 'A fast rising riser into a bright brass and choir hit, bigger and higher than before.'),
            ('tier_epic.mp3', 'Steps up to Epic Win', 2.5, False, False, 'A long powerful riser into the biggest brass, choir and thunder hit, the peak of a celebration.'),
            ('coin_shower.mp3', 'Coins bursting out', 5, True, False, 'Seamless loop of a heavy shower of gold coins pouring and bouncing onto a pile, bright and continuous.'),
            ('bigwin_end.mp3', 'Final amount lands', 2, False, True, 'A final heavy slam with a bright metallic ring-out and a sparkle tail, conclusive.'),
        ],
    },
    {
        'id': 'lantern-lode', 'name': 'Lantern Lode', 'folder': 'lantern-lode',
        'mood': 'Cosy gem mine. Warm wooden marimba, celesta and plucked strings, A major, about 104 BPM. Crystals, lantern fire, gold, wooden carts.',
        'items': [
            ('music_base.mp3', 'Base game, always', 30, True, True, 'Instrumental music loop: cosy adventurous cartoon mine theme in A major at 104 BPM, warm wooden marimba, celesta and pizzicato strings, soft brushed percussion and a light accordion, playful and warm, calm enough to play for hours.'),
            ('music_free.mp3', 'Free spins', 30, True, True, 'Instrumental music loop: exciting cartoon mine adventure in A major at 128 BPM, bouncy marimba, celesta runs, fiddle, hand claps and driving percussion, energetic and joyful.'),
            ('music_goldrush.mp3', 'Gold Rush', 30, True, True, 'Instrumental music loop: thrilling gold rush chase in E minor at 132 BPM, tense pizzicato strings, rattling percussion like mine cart wheels, banjo and brass stabs, suspenseful and exciting.'),
            ('amb_mine.mp3', 'Under the music', 30, True, False, 'Seamless ambience loop deep inside a cosy mine: soft water drips echoing, a crackling lantern flame, faint distant pickaxe taps and a gentle low wind, no music.'),
            ('spin_start.mp3', 'Spin pressed', 0.5, False, True, 'A short soft whoosh with a light crystal tinkle, like gems being swept off a table.'),
            ('gems_drop.mp3', 'New gems fall in', 1.0, False, True, 'A cascade of small polished gemstones dropping and clacking onto a wooden tray, bright and light, short.'),
            ('gem_land.mp3', 'One gem landing', 0.25, False, False, 'One small polished crystal landing on wood: a single soft clack with a tiny glassy ring.', 3),
            ('cluster_win.mp3', 'Cluster found', 1.0, False, True, 'A bright magical crystal chime chord rising, sparkling and glassy, a satisfying win.'),
            ('gem_pop.mp3', 'Each winning gem bursts', 0.35, False, True, 'One crystal gem shattering into tiny sparkling glass chips, short, bright and crisp.', 3),
            ('tumble_1.mp3', 'First tumble in a chain', 0.8, False, False, 'A light wooden marimba run going upward with a sparkle, playful.'),
            ('tumble_2.mp3', 'Next tumble, bigger', 0.9, False, False, 'A brighter, higher wooden marimba run going upward with more sparkle, more excited.'),
            ('tumble_3.mp3', 'Third tumble and beyond', 1.0, False, False, 'The highest, fastest wooden marimba and celesta run with a burst of sparkle, very excited.'),
            ('lantern_land.mp3', 'Lantern lands', 0.9, False, True, 'A small iron lantern set down on rock with a warm whoosh of flame flaring up, cosy and magical.'),
            ('lantern_up.mp3', 'Lantern gains +1', 0.6, False, True, 'A short bright rising pluck with a little fire crackle, like a flame growing stronger.'),
            ('lantern_hop.mp3', 'Lantern hops to a new cell', 0.6, False, False, 'A playful springy hop whoosh with a trail of crackling embers.'),
            ('giant_gem.mp3', 'Giant gem drops', 1.6, False, True, 'A huge crystal slamming down onto wood with a deep thud, a big glassy ring and a shower of sparkle.'),
            ('nugget_land.mp3', 'Gold nugget lands (slow motion)', 1.5, False, True, 'A heavy gold nugget landing in slow motion with a deep warm thud and a long shimmering metallic ring, dramatic.'),
            ('nugget_fly.mp3', 'Nugget flies to the cart', 1.0, False, True, 'A soft magical whoosh with a twinkling sparkle trail, travelling away.'),
            ('cart_add.mp3', 'Nugget drops into the cart', 0.8, False, True, 'A gold nugget dropping into a wooden mine cart full of gold: a solid clunk with clinking gold.'),
            ('chalk_mark.mp3', 'Chalk tally mark', 0.4, False, False, 'One quick chalk stroke scratched on a wooden plank, short and dry.'),
            ('freespins_trigger.mp3', 'Free spins triggered', 3, False, True, 'A joyful cartoon fanfare: a marimba and celesta flourish into a bright brass and bell chord with sparkles and a cheer, exciting.'),
            ('cart_full.mp3', 'Cart full, Gold Rush begins', 2.5, False, True, 'A wooden mine cart creaking as it tips over, then a huge cascade of gold nuggets pouring out with a heavy rumble.'),
            ('goldrush_coin.mp3', 'Nugget coin sticks', 0.7, False, True, 'A heavy gold coin slamming down onto a stone slot and sticking with a solid metallic clunk and a short ring.', 3),
            ('goldrush_respin.mp3', 'Respin sweep', 1.0, False, False, 'A quick rattling sweep like a mine cart rolling past fast, ending in a soft thud.'),
            ('respins_reset.mp3', 'Respins back to 3', 0.8, False, True, 'A bright short three-note rising chime, hopeful and clear.'),
            ('goldrush_collect.mp3', 'Each prize flies to the bubble', 0.5, False, False, 'A light coin swoosh ending in a bright coin clink.', 3),
            ('jackpot_full.mp3', 'Full board jackpot', 4, False, False, 'A massive triumphant fanfare: deep boom, full brass, choir and cascading gold coins with a long sparkle tail, a huge jackpot.'),
            ('count_loop.mp3', 'Win counting up', 2, True, True, 'Seamless loop of fast rhythmic coin ticking with a light marimba tick, bright and even.'),
            ('count_end.mp3', 'Count finishes', 0.8, False, True, 'A warm bright ding with a little crystal sparkle, final.'),
            ('bigwin_start.mp3', 'Big win plaque', 2.5, False, True, 'A big cheerful cartoon fanfare hit with brass, marimba, a deep drum and a shower of coins, a celebration starting.'),
            ('bigwin_end.mp3', 'Final amount lands', 2, False, False, 'A final warm brass and bell hit with a long sparkle ring-out.'),
            ('digby_cheer.mp3', 'Digby cheers', 1.2, False, False, 'A small cute cartoon mole character giving a happy squeaky cheer, short and adorable, no words.'),
            ('digby_gasp.mp3', 'Digby gasps', 0.8, False, False, 'A small cute cartoon mole character giving a surprised squeaky gasp, short, no words.'),
        ],
    },
    {
        'id': 'crash', 'name': 'Crash', 'folder': 'crash',
        'mood': 'Sleek jet climbing from a dusk city into space. Modern electronic, tense and rising.',
        'items': [
            ('music_wait.mp3', 'Between rounds', 30, True, False, 'Instrumental music loop: sleek modern electronic in F minor at 100 BPM, soft pulsing synth bass, airy pads and a light hi-hat groove, cool and anticipatory, low energy.'),
            ('countdown_tick.mp3', 'Each second before launch', 0.2, False, True, 'One crisp short digital countdown beep, clean and modern.'),
            ('takeoff.mp3', 'Jet launches', 3, False, True, 'A sleek private jet engine spooling up fast and roaring off into the sky, powerful whoosh, modern and clean.'),
            ('engine_loop.mp3', 'While climbing', 10, True, True, 'Seamless loop of a smooth jet engine roar at cruising power with steady rushing wind, even and constant.'),
            ('wind_rise.mp3', 'Climb gets faster', 6, False, False, 'Rushing wind rising steadily in pitch and intensity, like going faster and faster through the sky.'),
            ('milestone.mp3', 'Passing 2×, 10×, 100×', 0.8, False, True, 'A bright short rising synth chime with sparkle, a level-up feeling.'),
            ('cashout.mp3', 'Player cashes out', 1.0, False, True, 'A satisfying modern cash-out sound: a bright synth chime and a crisp coin clink together, rewarding.'),
            ('crash.mp3', 'Jet crashes', 2.5, False, True, 'A jet engine cutting out with a sharp whine, then a loud explosion and a deep boom with crackling debris.'),
            ('bet_placed.mp3', 'Bet placed for the round', 0.4, False, False, 'A short soft confirm tone with a single casino chip click.'),
        ],
    },
    {
        'id': 'plinko', 'name': 'Plinko', 'folder': 'plinko',
        'mood': 'Glossy balls bouncing down pegs. Bright, tactile, satisfying.',
        'items': [
            ('drop.mp3', 'Ball released', 0.4, False, True, 'A small glossy ball released from a dispenser: a short soft pop with a tiny plastic click.'),
            ('peg_hit.mp3', 'Ball hits a peg', 0.12, False, True, 'One small hard glossy ball tapping a smooth peg: a single tiny bright tink, very short and clean.', 4),
            ('land_low.mp3', 'Lands on a low multiplier', 0.5, False, True, 'A soft dull thunk of a small ball dropping into a slot, gentle, no reward.'),
            ('land_mid.mp3', 'Lands on a middle multiplier', 0.8, False, True, 'A ball dropping into a slot followed by a pleasant short bright chime, a small reward.'),
            ('land_high.mp3', 'Lands on a high multiplier', 1.5, False, True, 'A ball dropping into a slot followed by a bright rising chime chord with coin clinks and sparkle, a big reward.'),
            ('land_top.mp3', 'Lands on the top multiplier', 3, False, False, 'A ball landing in the jackpot slot: a big triumphant synth and bell fanfare with a shower of coins, a huge reward.'),
            ('music_base.mp3', 'Background (optional)', 30, True, False, 'Instrumental music loop: light bouncy modern electronic in C major at 112 BPM, plucky synths and soft marimba, playful and cheerful, low energy.'),
        ],
    },
    {
        'id': 'wheel', 'name': 'Wheel', 'folder': 'wheel',
        'mood': 'Flat, clean, Stake-like. A precise clicker and clean chimes.',
        'items': [
            ('spin_start.mp3', 'Spin starts', 0.6, False, True, 'A quick clean whoosh, like a light wheel being flicked into a fast spin.'),
            ('tick.mp3', 'Each segment passing the marker', 0.08, False, True, 'One single tiny crisp plastic clicker tick, like a wheel flapper hitting a peg, very short and dry.', 3),
            ('stop.mp3', 'Wheel stops', 0.4, False, False, 'A soft muted stop click, like a light wheel settling.'),
            ('win_small.mp3', 'Win up to 2×', 0.8, False, True, 'A clean short bright chime, two notes rising, modern and pleasant.'),
            ('win_big.mp3', 'Win 3× and above', 1.8, False, True, 'A clean bright rising synth chime chord with coin sparkle, rewarding and modern.'),
            ('lose.mp3', 'Lands on 0×', 0.5, False, True, 'A soft low muted tone, gentle and short, not sad or harsh.'),
        ],
    },
    {
        'id': 'chicken', 'name': 'Chicken', 'folder': 'chicken',
        'mood': 'A chicken crossing a city road at night. Playful, a little tense.',
        'items': [
            ('amb_road.mp3', 'Under the game', 30, True, True, 'Seamless ambience loop of a city road at night: distant traffic hum, occasional far-off cars passing, a soft breeze, no music, no horns.'),
            ('hop.mp3', 'Chicken hops a lane', 0.5, False, True, 'A light springy cartoon hop whoosh with a soft flap of wings.'),
            ('land_cover.mp3', 'Lands on a manhole cover', 0.4, False, True, 'Small feet landing on a metal manhole cover: a light hollow metallic clank.', 2),
            ('cluck.mp3', 'Chicken clucks', 0.6, False, False, 'A single cute short chicken cluck, clean, no background.', 3),
            ('coin.mp3', 'Cover turns into a coin', 0.7, False, True, 'A bright coin flip ring with a short sparkle, rewarding.'),
            ('barrier_slam.mp3', 'Concrete barrier drops', 1.0, False, True, 'A heavy concrete block dropping onto asphalt: a deep slam with a short gravel rattle and dust.'),
            ('car_pass.mp3', 'Car speeds by', 1.5, False, True, 'A car speeding past fast on a city road, a quick doppler whoosh, close.', 2),
            ('car_brake.mp3', 'Car stops at the barrier', 1.2, False, False, 'A car braking hard with a short tyre squeal and stopping.'),
            ('hit.mp3', 'Chicken is hit', 1.2, False, True, 'A cartoon chicken squawk of surprise followed by a soft comic bonk, funny not violent.'),
            ('cashout.mp3', 'Cash out', 1.0, False, True, 'A satisfying cash-out sound: a bright chime with a crisp coin clink, rewarding.'),
            ('next_lane_hum.mp3', 'Next lane ring (optional)', 4, True, False, 'Seamless loop of a very soft electric hum with a faint shimmer, calm and subtle.'),
        ],
    },
    {
        'id': 'blackjack', 'name': 'Blackjack', 'folder': 'blackjack',
        'mood': 'Classy grey felt table, sleek and expensive. Real cards and clay chips.',
        'items': [
            ('amb_lounge.mp3', 'Under the table (optional)', 30, True, False, 'Instrumental music loop: smooth late-night lounge jazz in Bb at 84 BPM, soft brushed drums, upright bass and mellow electric piano, classy and quiet.'),
            ('deal.mp3', 'Card dealt', 0.35, False, True, 'A single playing card sliding fast across a felt table and landing: a quick soft swish and a light tap.', 3),
            ('flip.mp3', 'Card turned over', 0.3, False, True, 'A single playing card flipped over on felt: a quick crisp snap.', 2),
            ('chip.mp3', 'One chip placed', 0.25, False, True, 'A single heavy clay casino chip placed on felt: one soft solid click.', 2),
            ('chips_stack.mp3', 'Chips pushed in', 0.6, False, True, 'A small stack of clay casino chips being pushed and clacking together, short.'),
            ('shuffle.mp3', 'New shoe shuffled', 1.5, False, False, 'Cards being riffle shuffled by a dealer, crisp and fast.'),
            ('win.mp3', 'Hand won', 1.0, False, True, 'A classy short win chime: a warm bell and soft chips clacking, elegant.'),
            ('blackjack.mp3', 'Blackjack', 2.0, False, True, 'An elegant triumphant sting: a bright bell chord with a soft jazzy brass swell and chips cascading, a premium reward.'),
            ('push.mp3', 'Push (tie)', 0.6, False, False, 'A neutral soft two-note tone, calm, neither happy nor sad.'),
            ('lose.mp3', 'Hand lost or bust', 0.6, False, True, 'A soft low muted thud with a gentle falling tone, short, not harsh.'),
        ],
    },
    {
        'id': 'scratch', 'name': 'Scratch cards (shared by all three)', 'folder': 'scratch',
        'mood': 'Real scratch cards: a coin on latex, satisfying reveals.',
        'items': [
            ('scratch_loop.mp3', 'While scratching', 3, True, True, 'Seamless loop of a coin scratching latex off a lottery scratch card, close up, continuous grainy scraping, steady.'),
            ('reveal.mp3', 'A symbol fully uncovered', 0.3, False, True, 'A tiny soft pop with a light tick, like a sticker uncovered, very short.', 3),
            ('match.mp3', 'A matching symbol', 0.7, False, True, 'A bright short magical chime, two notes rising, a little reward.'),
            ('reveal_all.mp3', 'Reveal all button', 1.2, False, False, 'A fast sweeping scratch across a whole card followed by a soft shimmer.'),
            ('lose.mp3', 'Card with no win', 0.6, False, True, 'A gentle soft low tone, short and kind, not sad or harsh.'),
        ],
    },
    {
        'id': 'emerald-fortune', 'name': 'Emerald Fortune', 'folder': 'emerald-fortune',
        'mood': 'Green, lucky, Celtic touch: harp, bells, gold coins.',
        'items': [
            ('win_small.mp3', 'Small win', 1.2, False, True, 'A short lucky Celtic win sting: a quick harp flourish and a bright bell, cheerful.'),
            ('win_big.mp3', 'Big win', 3, False, True, 'A big joyful Celtic celebration: harp run, tin whistle melody, bodhran drum and a shower of gold coins, triumphant.'),
        ],
    },
    {
        'id': 'tycoon-street', 'name': 'Tycoon Street', 'folder': 'tycoon-street',
        'mood': 'Property tycoon: cash registers, big-band brass, money.',
        'items': [
            ('win_small.mp3', 'Small win', 1.2, False, True, 'A short cash register ka-ching with a quick jazzy brass stab, cheerful.'),
            ('win_big.mp3', 'Big win', 3, False, True, 'A big band brass fanfare with a cash register ka-ching, coins pouring and a crowd cheer, rich and triumphant.'),
        ],
    },
    {
        'id': 'gold-bullion', 'name': 'Gold Bullion', 'folder': 'gold-bullion',
        'mood': 'Heavy gold bars in a vault: weighty metal, rich brass.',
        'items': [
            ('win_small.mp3', 'Small win', 1.2, False, True, 'A heavy gold bar set down on a stack with a solid metallic clunk and a bright ring, rewarding.'),
            ('win_big.mp3', 'Big win', 3, False, True, 'A heavy steel vault door swinging open with a deep clunk, then rich triumphant brass and gold bars clanking, a huge reward.'),
        ],
    },
]


def rows():
    for g in GAMES:
        for it in g['items']:
            file, when, sec, loop, star, prompt = it[:6]
            keep = it[6] if len(it) > 6 else 1
            full = prompt if loop else f'{prompt} {CLEAN}'
            yield g, dict(file=file, when=when, seconds=max(0.5, sec), loop=loop, star=star, prompt=full, keep=keep,
                          influence=0.4 if loop and 'music' in prompt.lower() else 0.6)


def main():
    data = []
    for g in GAMES:
        data.append(dict(id=g['id'], name=g['name'], folder=g['folder'], mood=g['mood'], items=[]))
    by = {d['id']: d for d in data}
    for g, r in rows():
        by[g['id']]['items'].append(r)
    (HERE / 'sound-prompts.json').write_text(json.dumps(data, indent=1))
    total = sum(len(d['items']) for d in data)
    stars = sum(1 for d in data for r in d['items'] if r['star'])
    md = [
        '# Sound prompts: every game',
        '',
        f'{total} sounds ({stars} must-haves marked ★), all made in **ElevenLabs → Sound Effects** (elevenlabs.io/app/sound-effects).',
        '',
        'For each one: paste the prompt, set **Duration** and **Loop** as listed, Prompt influence as listed (0.6 = follow the words closely; 0.4 for music so it plays more freely).',
        'Very short sounds are set to 0.5 s (the shortest that comes out clean); I trim them. Each generation gives 4 takes: keep the best one, or the best few where it says "keep 3" (name them `_1`, `_2`, `_3`).',
        'Save as MP3 into `~/Downloads/sounds/<folder>/<file name>` and tell me when a folder is ready; I trim, level and wire them in.',
        '',
    ]
    for d in data:
        md += [f"## {d['name']}  (folder `{d['folder']}`)", '', f"_{d['mood']}_", '']
        for r in d['items']:
            name = r['file'] if r['keep'] == 1 else r['file'].replace('.mp3', '_1.mp3 … _%d.mp3' % r['keep'])
            md += [
                f"**{'★ ' if r['star'] else ''}{name}** · {r['when']} · {r['seconds']} s · loop {'on' if r['loop'] else 'off'} · influence {r['influence']}",
                '',
                '```',
                r['prompt'],
                '```',
                '',
            ]
    (HERE / 'sound-prompts.md').write_text('\n'.join(md))
    print(total, 'sounds,', stars, 'must-haves')


if __name__ == '__main__':
    main()
