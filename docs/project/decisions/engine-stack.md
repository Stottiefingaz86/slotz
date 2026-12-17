# Decision (proposed): engine stack for Slot maker — 5 Dec 2026

## Evidence (5 providers, 8 games inspected)
| | Hacksaw | Habanero | Betsoft | Pragmatic | Push Gaming |
|---|---|---|---|---|---|
| Game(s) | Le Gift Grabber | Sahara's Riches, Hot Hot Fruit, Battle The Beast | The Shopaholic | Sweet Bonanza Xmas 2500 | Razor Nudge |
| Engine | Haxe + Heaps | PixiJS 7.4.3 + Slots-Common | In-house WebGL2 | In-house "UHT" on PixiJS 3.0.2 fork | **PixiJS 8.14.3 (WebGPU) + React 18.3** |
| Animation | spine-hx + tweenx | pixi-spine + GSAP + Flump | spine-webgl 4.1.55 (.skel) | in-house | Spine + GSAP |
| Textures | KTX2/Basis, common/HD | n/a | AVIF/PNG/JPG | base64 in 55 JSON packs + KTX | atlases with PNG + WebP variants, KTX/Basis support |
| Audio | 127 MP4 | 8–13 OGG sprites | 62 MP4 | n/a | 141 OGG |
| Canvas | 1080×1412 | 662×706 | 1921×2048 | 993×1059 | 1841×1963 |
| Payload | ~28 MB | 6.4–8.4 MB | hidden | ~28 MB | ~19 MB |
| Protocol | casino shell + event bus | JSON outcome + typed `featuresList` | form `PLACEBET` → `STOPREEL` | form `doSpin` per tumble, `na` next action, `doCollect` | REST JSON two-phase action commit + saved client-state |

## Conclusions
1. No shared engine among the top providers; Pragmatic (the largest) runs on a 2015 fork. Engine choice doesn't make a hit; maths, art, motion and cadence do
2. **Push Gaming, a top-tier studio, already ships on PixiJS v8 + WebGPU + Spine + React**, a direct match for our proposed stack
3. Common to all: thin client, server-side maths, one engine per catalogue, Spine-class animation, virtual reels from the server

## Proposed stack
- **TypeScript + PixiJS v8** (WebGPU with WebGL2 fallback); one universal build with device tiers
- **Official Spine runtime for Pixi v8**, binary `.skel`; **GSAP** for motion
- **React** for the HTML UI shell (menus, history, settings, bonus buy) on top of the canvas, as Push does
- Textures: **KTX2/Basis** + AVIF/WebP picked by browser support; common/HD tiers; binary over HTTP/2
- **Audio sprites** in a few bundles

## Proposed architecture (best of all five)
- Hacksaw: core → slot-common → game layers; typed event bus; standard state machine; speed modes and win tiers as data
- Habanero: one versioned engine build for the whole catalogue; typed feature events in the outcome
- Pragmatic / Push: server-driven `nextActions`; idempotent, ordered requests
- **Push: two-phase action commit (create → complete) + saved client presentation state → exact resume mid-animation**
- Push: one typed layer per feature (`mysteryGrid`, `coinsGrid`) alongside base `grid` and `extendedGrid`
- Pragmatic: server-saved player settings; low-end flag and battery saver; runtime patch hook
- Betsoft: request IDs and client timestamps for audit
- Push: RGS separated from the operator wrapper; RTP version in the game id
