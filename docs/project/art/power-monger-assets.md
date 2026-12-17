# Power Monger: asset list and Gemini prompts (7 Dec 2026)

Power Monger is the new name for Thunder Wheel: a 3×3 storm wheel game. The bar is BGaming's Wheel of Power, which is fully painted: every part of the machine is illustrated, nothing is flat vector.

**Already in:**
- Background (the Zeus-free storm sky).
- Logo (cut out from white).
- Reel spin.
- Lightning.
- Bolt symbol: a crowned skull on a bronze gear.
- Gems, all in the same blocky carved-gold setting:
  - diamond on the A
  - ruby on the K
  - sapphire with a rune ring on the Q
- Idle glints and light sweeps on the gems.

**Paytable (matched to Wheel of Power):**
- Highs pay 6×, 4× and 3×.
- The three gems each pay a flat 0.5×.
- Premiums land more often, so a full grid of them (Gold Rush) comes about 1 in 4,100 spins.
- The books were rebuilt: base RTP 96.00%, hit rate 28.9%, bolt respin about 1 in 74.

## House style (paste at the top of every prompt)

> Painted mobile slot game art, premium casino quality, clean outlines, saturated colour, lit from the top left. Ancient Greek temple style: weathered warm sandstone and cream marble blocks with chips, cracks and dark mortar joints, inlaid with polished gold Greek-key (meander) bands. Deep purple and electric blue accents. Flat lime-green background; nothing touches the edges; no text.

Leave out the green-background line for backgrounds.

The stone matches the procedural wheel rim, which Chris liked; its thin drawn gold lines didn't work. So the gold goes into Greek-key inlays, not thin lines.

## Priority 1: the biggest jump

**1. Reel frame**

There are two ways to deliver it; option A is best.

*A. One complete frame* (2048 × 2048, square)
> A square frame for a 3×3 slot machine reel window, seen perfectly straight on, symmetrical, built like the doorway of a Greek temple. The top and bottom borders are chunky weathered sandstone blocks with dark mortar joints, each with a polished gold Greek-key band running along it. The left and right sides are short fluted marble columns with gold Ionic capitals and bases. The corners are heavy square stone blocks with a gold rosette and a small purple gem. At the top centre, a small triangular temple pediment rises above the border holding a crowned skull on a bronze gear, with gold lightning bolts fanning out of the crown. A thin gold bead runs round the inside edge. The opening in the middle is a perfect square, completely empty flat lime green. The border is about 9% of the image width on every side.

*B. Parts* (if the square opening comes out bent)
- **Stone beam** (2048 × 320)
  > One straight horizontal frame border: chunky weathered sandstone blocks with dark mortar joints and a polished gold Greek-key band along the middle, flat ends. On flat lime green.
- **Corner** (512 × 512)
  > A heavy square sandstone corner block with a gold rosette and a small purple gem. On flat lime green.
- **Top crest** (1024 × 768)
  > A small Greek temple pediment holding a crowned skull on a bronze gear, gold lightning fanning out of the crown. On flat lime green.

**2. Wheel rim** (2048 square)
> A circular ring for a prize wheel, seen straight on: about 22 chunky weathered sandstone blocks with dark mortar joints, small cracks and chips. A polished gold Greek-key band runs round the inner edge. Two small gold lightning bolts are fixed to the stone at the 1 o'clock and 5 o'clock positions. The centre is completely empty flat lime green.

If this comes back good, the painted rim replaces the drawn rim and its gold lines; the coloured slices and numbers stay in code.

**3. Wheel hub** (1024 square)
> A round boss for the centre of a prize wheel, seen straight on: a ring of weathered sandstone with a gold Greek-key band, a domed purple gemstone centre with a small gold crowned skull and a lightning bolt.

**4. Wheel ticker / pointer** (1024 square)
> A gold pointer that clamps onto the right edge of a prize wheel and points left into it: a sharp gold blade coming out of a small stone block carved with a crowned skull, two small gold lightning bolts either side. Compact, readable at 80 pixels.

**5. Portrait background** (1440 × 2560)
> Vertical mobile game background: the same purple and blue storm sky as the landscape version (towering cumulonimbus clouds, magenta and violet glow, stars, forked lightning), composed tall, with calmer darker sky in the middle third where the reels sit. Painted, no characters, no text.

The current portrait background is a crop of the landscape one blown up 4×, so it's soft on phones.

## Priority 2: high symbols

The buffalo, eagle and wolf were painted for Thunder Herd and don't belong to a crowned-skull tyrant. Suggested replacements, as full square tiles in a sandstone and gold Greek-key border:

**6. H1: The Power Monger** (1024 square)
> A menacing crowned skull king wearing a gold crown of lightning bolts, glowing electric blue eyes, a purple royal collar, storm clouds behind. Heroic, not gory.

**7. H2: Storm crown** (1024 square)
> A heavy gold crown with purple gemstones and lightning arcing between its points, on a purple storm background.

**8. H3: Thunder gauntlet** (1024 square)
> An armoured gold gauntlet clenching a crackling ball of lightning, purple storm background.

**9. Gold coin (Gold Rush)** (1024 square)
> A thick gold coin seen straight on, stamped with a crowned skull on a gear, a Greek-key ring round the edge, sparkles.

## Priority 3: feature screens and UI

**10. Feature intro panel** (2048 × 1400)
> A wide popup panel for a slot game feature: a sandstone temple frame with gold Greek-key bands and a purple velvet centre, crowned skull on a small pediment at the top. Empty centre for text.

**11. Big-win word art** (three images, 2048 × 900 each)
> Slot game big win title "BIG WIN" in chunky gold 3D letters with a thick purple outline, lightning bolts and gold coins bursting behind.

Repeat for "MEGA WIN" and "EPIC WIN". This is the only place text is wanted.

**12. Level meter frame** (1024 × 2048)
> A tall narrow frame for a progress meter: a fluted marble column split down the middle into a recess of deep purple, gold Ionic capital at the top and base at the bottom, gold Greek-key trim. Empty recess (green).

**13. Buy-feature cards** (four images, 1024 × 1280)
> A collectable card illustration for a slot bonus: [Bolt Respin: three lightning bolts striking a grid / Charged Respin: six bolts, more intense / Gold Rush: a pile of gold coins with crowned-skull stamps / Storm Surge: a giant lightning bolt engulfing the whole frame]. Sandstone and gold Greek-key card border, no text.

**14. Lobby key art** (1600 × 2000)
> Promo key art: the Power Monger, a crowned skull storm king on a stone throne in a ruined Greek temple, raising a hand crackling with lightning, a giant prize wheel behind him, purple storm sky. Cinematic, room at the bottom for the logo.

## Delivery

Drop images into the chat as they come. Claude keys out the green (`tools/art/key_green.py`), trims, sizes and wires each piece in, then republishes.

The engine already has a slot for each piece:
- A complete frame image replaces the wooden beam frame; its border width is measured on arrival.
- The parts version uses the beam, corner and crest slots.
- The rim, hub and ticker replace the drawn wheel parts.
- The slices stay procedural, so the three tier colours still work.
