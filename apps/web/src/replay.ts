import { esc } from './ui.js';

/** a round rebuilt from its record (Originals and scratch cards), as the back office and My Bets draw it */
export type RoundRec = { kind: string; ok: boolean; reason?: string; x: number; won: boolean; launchUrl?: string; [k: string]: unknown };

const xs = (x: number) => `${x >= 100 ? Math.round(x).toLocaleString('en-US') : +x.toFixed(2)}×`;

/** what the player saw, drawn from the record (Originals and scratch cards) */
export function recordStage(rec: RoundRec) {
  const res = `<div class="rp-res ${rec.won ? 'won' : ''}">${rec.won ? `Won <b>${xs(rec.x)}</b>` : 'No win'}</div>`;
  if (rec.kind === 'plinko') {
    const rows = rec.rows as number, path = rec.path as number[], table = rec.table as number[], bucket = rec.bucket as number;
    const W = 520, top = 26, gap = 22, cw = W / (rows + 2);
    const px = (r: number, i: number) => W / 2 + (i - r / 2) * cw;
    let pegs = '';
    for (let r = 0; r < rows; r++) for (let i = 0; i <= r + 2; i++) pegs += `<circle cx="${px(r + 2, i).toFixed(1)}" cy="${top + r * gap}" r="2.6" class="peg"/>`;
    // the ball starts between the top pegs and takes one step right per 1 in its path
    let k = 1, pts = `${W / 2},${top - 18}`;
    path.forEach((b, r) => {
      k += b;
      pts += ` ${(W / 2 + (k - 1 - (r + 1) / 2) * cw + cw / 2 - cw / 2).toFixed(1)},${top + r * gap + gap / 2}`;
    });
    const bw = W / (table.length + 1);
    const by = top + rows * gap + 6;
    const buckets = table.map((x, i) => `<g class="pb ${i === bucket ? 'on' : ''}"><rect x="${(bw / 2 + i * bw + 1.5).toFixed(1)}" y="${by}" width="${(bw - 3).toFixed(1)}" height="24" rx="5"/><text x="${(bw + i * bw).toFixed(1)}" y="${by + 16}">${x >= 100 ? Math.round(x) : +x.toFixed(1)}</text></g>`).join('');
    const ex = (bw + bucket * bw).toFixed(1);
    return `<div class="rp-rec"><svg viewBox="0 0 ${W} ${by + 30}" class="rp-plinko">${pegs}<polyline points="${pts} ${ex},${by - 4}" class="trail"/>${buckets}<circle r="6" class="ball"><animateMotion dur="2.2s" fill="freeze" path="M${(pts + ` ${ex},${by - 4}`).split(' ').join(' L')}"/></circle></svg>
      <p class="rp-cap">${rows} rows · ${esc(String(rec.risk))} risk · landed in bucket ${bucket + 1} of ${table.length}</p>${res}</div>`;
  }
  if (rec.kind === 'wheel') {
    const n = rec.segments as number, table = rec.table as number[], seg = rec.segment as number;
    const R = 120, r0 = 82, c = 140;
    const arc = (i: number) => {
      const a0 = (i / n) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2;
      const p = (a: number, rr: number) => `${(c + rr * Math.cos(a)).toFixed(2)},${(c + rr * Math.sin(a)).toFixed(2)}`;
      return `M${p(a0, R)} A${R},${R} 0 0 1 ${p(a1, R)} L${p(a1, r0)} A${r0},${r0} 0 0 0 ${p(a0, r0)}Z`;
    };
    const max = Math.max(...table);
    const tone = (x: number) => (x === 0 ? 'z' : x >= max ? 't4' : x >= 3 ? 't3' : x >= 1.5 ? 't2' : 't1');
    const turn = 360 * 4 - ((seg + 0.5) / n) * 360;
    return `<div class="rp-rec"><div class="rp-wheel"><svg viewBox="0 0 280 280"><g class="spin" style="--turn:${turn}deg">${table.map((x, i) => `<path d="${arc(i)}" class="ws ${tone(x)} ${i === seg ? 'on' : ''}"/>`).join('')}</g><path d="M${c - 9},6 L${c + 9},6 L${c},26Z" class="ptr"/><text x="${c}" y="${c + 8}" class="wx">${xs(table[seg] ?? 0)}</text></svg></div>
      <p class="rp-cap">${n} segments · ${esc(String(rec.risk))} risk · landed on segment ${seg + 1}</p>${res}</div>`;
  }
  if (rec.kind === 'roulette') {
    // the pocket the ball landed in, then every chip on the table and whether it won
    const n = rec.pocket as number, red = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
    const col = n === 0 ? '#1f9d5a' : red.includes(n) ? '#d23b47' : '#2a2e35';
    const bets = (rec.bets as { key: string; amount: number }[]) ?? [];
    return `<div class="rp-rec"><div style="display:flex;align-items:center;gap:16px;margin-bottom:12px"><span style="width:64px;height:64px;border-radius:50%;display:grid;place-items:center;background:${col};color:#fff;font-weight:900;font-size:26px;box-shadow:0 0 0 3px #fff">${n}</span><b>Landed on ${n}</b></div>
      <table class="tb"><thead><tr><th>Bet</th><th>Stake</th></tr></thead><tbody>${bets.map((b) => `<tr><td>${esc(b.key)}</td><td>${(b.amount / 1e6).toFixed(2)}</td></tr>`).join('')}</tbody></table>${res}</div>`;
  }
  if (rec.kind === 'craps') {
    // the two dice, the point before the roll, and every bet on the table and how it settled
    const d = (rec.dice as number[]) ?? [], table = (rec.table as Record<string, number>) ?? {}, ev = (rec.settled as { key: string; result: string; paid: number; to?: string }[]) ?? [];
    const die = (v: number) => `<span style="width:52px;height:52px;border-radius:12px;display:grid;place-items:center;background:#f6f7fa;color:#0b0c0f;font-weight:900;font-size:24px">${v}</span>`;
    const outcome = (k: string) => { const e = ev.find((x) => x.key === k); return e ? `${e.result}${e.to ? ' → ' + e.to : ''}${e.paid ? ' · ' + (e.paid / 1e6).toFixed(2) : ''}` : 'stays up'; };
    return `<div class="rp-rec"><div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">${d.map(die).join('')}<b>${(d[0] ?? 0) + (d[1] ?? 0)} · ${rec.point ? `point ${rec.point}` : 'come-out roll'}</b></div>
      <table class="tb"><thead><tr><th>Bet</th><th>Stake</th><th>Result</th></tr></thead><tbody>${Object.entries(table).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${(v / 1e6).toFixed(2)}</td><td>${esc(outcome(k))}</td></tr>`).join('')}</tbody></table>${res}</div>`;
  }
  if (rec.kind === 'dice') {
    // the bar from 0 to 100: red underneath, the winning windows green on top, the roll marked where it landed
    const roll = rec.roll as number, mode = String(rec.mode), p = (rec.points as number[]) ?? [], W = 520, x0 = 20, x1 = W - 20;
    const px = (v: number) => x0 + ((x1 - x0) * v) / 100;
    const wins: [number, number][] = mode === 'under' ? [[0, p[0]!]] : mode === 'over' ? [[p[0]!, 100]] : mode === 'between' ? [[p[0]!, p[1]!]] : mode === 'outside' ? [[0, p[0]!], [p[1]!, 100]] : [[p[0]!, p[1]!], [p[2]!, p[3]!]];
    const label: Record<string, string> = { under: 'Roll under', over: 'Roll over', between: 'Between', outside: 'Outside', double: 'Two windows' };
    return `<div class="rp-rec"><svg viewBox="0 0 ${W} 90" class="rp-dice">
      <rect x="${x0}" y="40" width="${x1 - x0}" height="10" rx="5" fill="#e5484d"/>
      ${wins.map(([a, b]) => `<rect x="${px(a).toFixed(1)}" y="40" width="${(px(b) - px(a)).toFixed(1)}" height="10" fill="#2fd27a"/>`).join('')}
      ${[0, 25, 50, 75, 100].map((v) => `<text x="${px(v).toFixed(1)}" y="72" text-anchor="middle" fill="#8f99a6" font-size="11">${v}</text>`).join('')}
      ${p.map((v) => `<line x1="${px(v).toFixed(1)}" y1="32" x2="${px(v).toFixed(1)}" y2="58" stroke="#fff" stroke-width="2"/>`).join('')}
      <g transform="translate(${px(roll).toFixed(1)},20)"><rect x="-26" y="-14" width="52" height="22" rx="6" fill="${rec.won ? '#2fd27a' : '#e5484d'}"/><text y="2" text-anchor="middle" fill="#0b0d10" font-weight="800" font-size="12">${roll.toFixed(2)}</text></g>
    </svg>
      <p class="rp-cap">${esc(label[mode] ?? mode)} ${p.map((v) => v.toFixed(2)).join(' · ')} · rolled ${roll.toFixed(2)} · ${xs(Number(rec.multiplier))} on a win</p>${res}</div>`;
  }
  if (rec.kind === 'coinflip') {
    // every coin as it landed: gold for heads, silver for tails, ringed when it landed on the player's side
    const faces = String(rec.faces ?? ''), side = rec.side === 'tails' ? 'T' : 'H', k = Number(rec.atLeast ?? 1), hits = Number(rec.hits ?? 0);
    const coin = (f: string, i: number) => `<span style="--i:${i};width:44px;height:44px;border-radius:50%;display:grid;place-items:center;font-weight:900;font-size:15px;color:${f === 'H' ? '#5a3a00' : '#2b3138'};background:${f === 'H' ? 'radial-gradient(circle at 35% 30%,#fff1b8,#ffc23d 55%,#d4870f)' : 'radial-gradient(circle at 35% 30%,#ffffff,#c9d0d8 55%,#8c96a3)'};box-shadow:${f === side ? '0 0 0 3px #2fd27a' : '0 0 0 2px rgba(255,255,255,.12)'}">${f}</span>`;
    return `<div class="rp-rec"><div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px">${[...faces].map(coin).join('')}</div>
      <p class="rp-cap">Picked ${side === 'H' ? 'heads' : 'tails'} · ${faces.length} coin${faces.length === 1 ? '' : 's'}, at least ${k} · ${hits} landed on ${side === 'H' ? 'heads' : 'tails'} · ${xs(Number(rec.multiplier))} on a win</p>${res}</div>`;
  }
  if (rec.kind === 'crash') {
    const cx = rec.crashX as number, at = rec.cashedAt as number | null;
    const W = 520, H = 220, top = Math.max(2, cx * 1.08);
    const y = (x: number) => H - 20 - ((Math.log(x) / Math.log(top)) * (H - 40));
    const pts = Array.from({ length: 60 }, (_, i) => 1 + ((cx - 1) * i) / 59).map((x, i) => `${(30 + (i / 59) * (W - 50)).toFixed(1)},${y(x).toFixed(1)}`).join(' ');
    const ax = at ? 30 + ((at - 1) / Math.max(0.0001, cx - 1)) * (W - 50) : 0;
    return `<div class="rp-rec"><svg viewBox="0 0 ${W} ${H}" class="rp-crash"><line x1="30" y1="${H - 20}" x2="${W - 20}" y2="${H - 20}" class="ax"/><polyline points="${pts}" class="curve"/>
      <text x="${W - 22}" y="${Math.max(16, y(cx) - 10)}" class="cp" text-anchor="end">Crashed at ${xs(cx)}</text>
      ${at ? `<circle cx="${ax.toFixed(1)}" cy="${y(at).toFixed(1)}" r="6" class="co"/><text x="${(ax + 10).toFixed(1)}" y="${(y(at) + 18).toFixed(1)}" class="cot">Cashed out ${xs(at)}</text>` : ''}</svg>
      <p class="rp-cap">${at ? `The player cashed out at ${xs(at)} before the crash at ${xs(cx)}.` : `The player hadn't cashed out when it crashed at ${xs(cx)}.`}</p>${res}</div>`;
  }
  if (rec.kind === 'chicken') {
    const lanes = rec.lanes as number, cars = new Set(rec.cars as number[]), reached = rec.reached as number, ladder = rec.ladder as number[];
    const died = !rec.won;
    const cells = Array.from({ length: lanes }, (_, i) => {
      const crossed = i < reached, hit = died && i === reached;
      return `<div class="ln ${crossed ? 'ok' : ''} ${hit ? 'hit' : ''} ${cars.has(i) ? 'car' : ''}"><span class="lx">${xs(ladder[i] ?? 0)}</span><i>${hit ? '✕' : crossed ? '✓' : cars.has(i) ? '' : ''}</i></div>`;
    }).join('');
    return `<div class="rp-rec"><div class="rp-lanes">${cells}</div><p class="rp-cap">${esc(String(rec.difficulty))} · ${died ? `hit by a car in lane ${reached + 1}` : `crossed ${reached} lane${reached === 1 ? '' : 's'} and cashed out`} · cars were in the shaded lanes</p>${res}</div>`;
  }
  if (rec.kind === 'blackjack') {
    const RANK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUIT = ['♠', '♥', '♦', '♣'];
    const card = (c: number, i: number) => `<span class="cd ${Math.floor(c / 13) % 4 === 1 || Math.floor(c / 13) % 4 === 2 ? 'red' : ''}" style="--i:${i}">${RANK[c % 13]}<small>${SUIT[Math.floor(c / 13) % 4]}</small></span>`;
    const total = (cs: number[]) => {
      let t = 0, aces = 0;
      for (const c of cs) {
        const v = Math.min(10, (c % 13) + 1);
        t += v;
        if (v === 1) aces++;
      }
      return aces && t + 10 <= 21 ? t + 10 : t;
    };
    const RES: Record<string, string> = { blackjack: 'Blackjack', win: 'Win', push: 'Push', lose: 'Lose', bust: 'Bust' };
    const dealer = rec.dealer as number[], hands = rec.hands as { cards: number[]; result?: string; doubled: boolean; split: boolean }[];
    const ACT: Record<string, string> = { hit: 'Hit', stand: 'Stand', double: 'Double', split: 'Split', insurance: 'Insurance', noInsurance: 'No insurance' };
    return `<div class="rp-rec"><div class="rp-bj"><div class="bj-row"><span class="bj-l">Dealer <b>${total(dealer)}</b></span><div class="bj-c">${dealer.map(card).join('')}</div></div>
      ${hands.map((h, k) => `<div class="bj-row"><span class="bj-l">${hands.length > 1 ? `Hand ${k + 1}` : 'Player'} <b>${total(h.cards)}</b>${h.doubled ? ' <em>doubled</em>' : ''}</span><div class="bj-c">${h.cards.map(card).join('')}</div>${h.result ? `<span class="pill ${h.result === 'win' || h.result === 'blackjack' ? 'ok' : h.result === 'push' ? '' : 'bad'}">${RES[h.result] ?? h.result}</span>` : ''}</div>`).join('')}</div>
      <p class="rp-cap">${(rec.actions as string[]).length ? `Moves: ${(rec.actions as string[]).map((a) => ACT[a] ?? a).join(' → ')}` : 'No moves (settled on the deal)'}</p>${res}</div>`;
  }
  if (rec.kind === 'scratch') {
    const c = rec.card as { type?: string; winning?: number[]; spots?: { kind: string; n?: number; prize: number }[]; bars?: number[]; vault?: { key: boolean; prize: number }; panels?: { colour: string; street: number }[]; mult?: number };
    if (c.type === 'match3') {
      const count = new Map<number, number>();
      c.bars!.forEach((b) => count.set(b, (count.get(b) ?? 0) + 1));
      return `<div class="rp-rec"><div class="rp-grid g3">${c.bars!.map((b) => `<div class="sc ${count.get(b)! >= 3 ? 'hit' : ''}">${xs(b)}</div>`).join('')}</div><div class="rp-vault ${c.vault!.key ? 'hit' : ''}">Vault: ${c.vault!.key ? `key, wins ${xs(c.vault!.prize)}` : 'no key'}</div><p class="rp-cap">Three matching prizes win that prize.</p>${res}</div>`;
    }
    if (c.type === 'sets') {
      const have = new Map<string, number>();
      c.panels!.forEach((p) => have.set(p.colour, (have.get(p.colour) ?? 0) + 1));
      return `<div class="rp-rec"><div class="rp-grid g4">${c.panels!.map((p) => `<div class="sc set ${have.get(p.colour)! >= 3 ? 'hit' : ''}"><i style="background:var(--set-${p.colour})"></i>${esc(p.colour)} ${p.street + 1}</div>`).join('')}</div><p class="rp-cap">Multiplier ${xs(c.mult ?? 1)} · a full colour set wins its rent.</p>${res}</div>`;
    }
    const win = new Set(c.winning ?? []);
    return `<div class="rp-rec"><div class="rp-win">Winning numbers ${(c.winning ?? []).map((n) => `<b>${n}</b>`).join('')}</div><div class="rp-grid g5">${(c.spots ?? []).map((s) => {
      const hit = s.kind !== 'num' || win.has(s.n!);
      return `<div class="sc ${hit ? 'hit' : ''}"><b>${s.kind === 'num' ? s.n : s.kind === 'star' ? '★' : 'ALL'}</b><small>${xs(s.prize)}</small></div>`;
    }).join('')}</div><p class="rp-cap">A spot wins its prize when its number is a winning number (★ and ALL always win).</p>${res}</div>`;
  }
  return `<div class="empty">Nothing to show for this round.</div>`;
}

