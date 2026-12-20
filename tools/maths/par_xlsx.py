"""
PAR workbooks: one Excel file per game, built from build/par/par.json (written by tools/maths/par.ts).

    python3 tools/maths/par_xlsx.py                      # writes apps/web/public/par/<game>.xlsx + par.json
    for f in apps/web/public/par/*.xlsx; do python3 <xlsx skill>/scripts/recalc.py $f; done   # cache formula values
    python3 tools/maths/par_xlsx.py --pack               # folds the workbooks into par/workbooks.json

The back office reads par.json for the on-screen sheets and turns workbooks.json back into .xlsx downloads.
Derived columns (probabilities, RTP contributions, totals) are Excel formulas over the exact inputs,
so the sheet re-proves its own RTP. Inputs from the maths run are blue; formulas are black.
"""
import json
import os
import shutil
import sys
from datetime import datetime

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'build', 'par', 'par.json')
OUT = os.path.join(ROOT, 'apps', 'web', 'public', 'par')

FONT = 'Arial'
INK = Font(name=FONT, size=10)
INPUT = Font(name=FONT, size=10, color='0000FF')
BOLD = Font(name=FONT, size=10, bold=True)
TITLE = Font(name=FONT, size=16, bold=True, color='1B1530')
SUB = Font(name=FONT, size=10, color='6B6880')
HEAD = Font(name=FONT, size=10, bold=True, color='FFFFFF')
HEAD_FILL = PatternFill('solid', fgColor='2A1F57')
TOTAL_FILL = PatternFill('solid', fgColor='EEEAFB')
LINE = Border(bottom=Side(style='thin', color='D9D5E8'))
PCT = '0.000%'
PCT2 = '0.00%'
NUM = '#,##0'
X = '#,##0.00"×"'
ODDS = '"1 in "#,##0.00'


def sheet(wb, name, title, sub):
    ws = wb.create_sheet(name[:31])
    ws['A1'] = title
    ws['A1'].font = TITLE
    ws['A2'] = sub
    ws['A2'].font = SUB
    ws.sheet_view.showGridLines = False
    return ws


def header(ws, row, cols, widths=None):
    for i, c in enumerate(cols, start=1):
        cell = ws.cell(row=row, column=i, value=c)
        cell.font = HEAD
        cell.fill = HEAD_FILL
        cell.alignment = Alignment(horizontal='left' if i == 1 else 'right', vertical='center')
    ws.row_dimensions[row].height = 20
    if widths:
        for i, w in enumerate(widths, start=1):
            ws.column_dimensions[get_column_letter(i)].width = w


def put(ws, row, col, value, fmt=None, font=None, total=False):
    cell = ws.cell(row=row, column=col, value=value)
    if isinstance(value, str) and value.startswith('='):
        cell.font = BOLD if total else INK
    elif isinstance(value, (int, float)):
        cell.font = INPUT
    else:
        cell.font = font or (BOLD if total else INK)
    if fmt:
        cell.number_format = fmt
    cell.alignment = Alignment(horizontal='left' if col == 1 else 'right')
    cell.border = LINE
    if total:
        cell.fill = TOTAL_FILL
    return cell


def facts(ws, start, rows):
    """two-column label / value block"""
    ws.column_dimensions['A'].width = max(ws.column_dimensions['A'].width or 0, 34)
    ws.column_dimensions['B'].width = max(ws.column_dimensions['B'].width or 0, 22)
    r = start
    for label, value, fmt in rows:
        put(ws, r, 1, label)
        put(ws, r, 2, value, fmt)
        r += 1
    return r


def note(ws, row, text):
    c = ws.cell(row=row, column=1, value=text)
    c.font = SUB
    return row + 1


def num(v):
    if v == 'Infinity':
        return None
    return v


def vol(sd):
    return 'Low' if sd < 1.5 else 'Medium' if sd < 4 else 'High' if sd < 10 else 'Very high'


# ------------------------------------------------------------------ slots
def slot(wb, g, when):
    ws = sheet(wb, 'Summary', f"{g['name']}: PAR sheet", f'Slotzi · video slot · generated {when}')
    base = next(m for m in g['modes'] if m['mode'] == 'base')
    rows = [
        ('Max win', g['maxWinX'], X),
        ('Base game RTP (exact)', base['exact']['rtp'], PCT),
    ]
    if g.get('collector'):
        rows += [
            ('Mine cart bonus RTP share', g['collector']['rtpShare'], PCT),
            ('Total RTP', '=B5+B6', PCT),
        ]
    rows += [
        ('Hit rate', base['exact']['hitRate'], PCT2),
        ('Hit frequency', f"=1/B{4 + len(rows)}", ODDS),
        ('Standard deviation (per 1 staked)', base['exact']['sd'], '0.00'),
        ('Volatility', vol(base['exact']['sd']), None),
        ('Odds of the max win', base['exact']['maxOdds'], ODDS),
        ('Lookup rows (books)', base['books'], NUM),
    ]
    end = facts(ws, 4, rows)
    end = note(ws, end + 1, 'Exact figures come from the game lookup tables the RGS pays from (weight × payout per book).')
    note(ws, end, 'Blue cells are inputs from the maths run (tools/maths/par.ts); black cells are formulas.')

    ms = sheet(wb, 'Modes', 'Game modes', 'Every way to play, with its own exact RTP and a Monte Carlo check')
    cols = ['Mode', 'Cost (× bet)', 'RTP / EV (exact)', 'Declared', 'Hit rate', 'Std dev', 'Max ×', 'Max odds (1 in)', 'Books', 'MC rounds', 'MC result', 'z', 'MC check']
    header(ms, 4, cols, [22, 12, 16, 12, 11, 10, 10, 16, 11, 13, 13, 8, 11])
    r = 5
    for m in g['modes']:
        free = m.get('free')
        put(ms, r, 1, m['mode'] + (' (free bonus, EV × bet)' if free else ''))
        put(ms, r, 2, 0 if free else m['exact']['cost'], '0.00')
        put(ms, r, 3, m['exact']['rtp'], '0.000"×"' if free else PCT)
        put(ms, r, 4, m.get('declaredRtp') if m.get('declaredRtp') is not None else '—', PCT)
        put(ms, r, 5, m['exact']['hitRate'], PCT2)
        put(ms, r, 6, m['exact']['sd'], '0.00')
        put(ms, r, 7, m['exact']['maxX'], NUM)
        put(ms, r, 8, num(m['exact']['maxOdds']), NUM)
        put(ms, r, 9, m['books'], NUM)
        put(ms, r, 10, m['mc']['rounds'], NUM)
        put(ms, r, 11, m['mc']['rtp'], '0.000"×"' if free else PCT)
        put(ms, r, 12, m['mc']['z'], '0.00')
        put(ms, r, 13, f'=IF(ABS(L{r})<3.29,"PASS","CHECK")')
        r += 1
    note(ms, r + 1, 'MC check passes when the simulated result is within 3.29 standard errors of the exact figure (99.9%).')

    for m in g['modes']:
        free = m.get('free')
        ds = sheet(wb, f"Dist {m['mode']}", f"Win distribution: {m['mode']}", 'Share of rounds and of the RTP by win size (multiple of the bet)')
        header(ds, 4, ['Win size', 'Share of rounds', 'Hit (1 in)', 'Share of RTP', 'Cumulative rounds'], [18, 16, 14, 16, 18])
        r = 5
        for b in m['exact']['buckets']:
            put(ds, r, 1, b['name'])
            put(ds, r, 2, b['rounds'], '0.0000%')
            put(ds, r, 3, f'=IF(B{r}>0,1/B{r},"")', NUM)
            put(ds, r, 4, b['rtpShare'], PCT2)
            put(ds, r, 5, f'=SUM($B$5:B{r})', '0.0000%')
            r += 1
        put(ds, r, 1, 'Total', total=True)
        put(ds, r, 2, f'=SUM(B5:B{r - 1})', '0.0000%', total=True)
        put(ds, r, 3, '', total=True)
        put(ds, r, 4, f'=SUM(D5:D{r - 1})', PCT2, total=True)
        put(ds, r, 5, '', total=True)

    fs = sheet(wb, 'Features', 'Feature frequencies', 'How often each feature appears per base round')
    header(fs, 4, ['Mode', 'Feature', 'Frequency', 'Hit (1 in)'], [20, 24, 14, 16])
    r = 5
    for m in g['modes']:
        for tag, p in sorted(m.get('features', {}).items(), key=lambda kv: -kv[1]):
            put(fs, r, 1, m['mode'])
            put(fs, r, 2, tag)
            put(fs, r, 3, p, '0.0000%')
            put(fs, r, 4, f'=IF(C{r}>0,1/C{r},"")', '#,##0.0')
            r += 1

    vs = sheet(wb, 'Integrity', 'Book integrity', 'Every pre-generated round pays exactly what its lookup row says')
    header(vs, 4, ['Mode', 'Books read', 'Payout mismatches', 'Missing rows', 'Over max win', 'Unbooked rows'], [18, 14, 18, 14, 14, 14])
    r = 5
    for m in g['modes']:
        i = m['integrity']
        put(vs, r, 1, m['mode'])
        for k, key in enumerate(['books', 'mismatched', 'missing', 'overMax', 'unbooked'], start=2):
            put(vs, r, k, i[key], NUM)
        r += 1


# ------------------------------------------------------------------ scratch cards
def scratch(wb, g, when):
    ws = sheet(wb, 'Summary', f"{g['name']}: PAR sheet", f'Slotzi · scratch card · generated {when}')
    end = facts(ws, 4, [
        ('Cards per series', g['seriesSize'], NUM),
        ('Winning cards', f"=SUM('Prize series'!C5:C{4 + len(g['prizes'])})", NUM),
        ('Losing cards', '=B4-B5', NUM),
        ('RTP', "='Prize series'!F" + str(5 + len(g['prizes'])), PCT),
        ('Hit rate', '=B5/B4', PCT2),
        ('Hit frequency', '=B4/B5', ODDS),
        ('Max win', g['maxWinX'], X),
        ('Standard deviation (per 1 staked)', g['exact']['sd'], '0.00'),
        ('Volatility', vol(g['exact']['sd']), None),
    ])
    end = note(ws, end + 1, 'A scratch series is fixed: every card in a run of 10,000,000 is printed once, so the RTP below is exact.')
    note(ws, end, 'Blue cells are the printed series (packages/platform); black cells are formulas.')

    ps = sheet(wb, 'Prize series', 'Prize series', 'Cards per 10,000,000 that pay each prize')
    header(ps, 4, ['Prize', 'Pays (× stake)', 'Cards', 'Probability', 'Odds (1 in)', 'RTP contribution'], [30, 16, 14, 14, 16, 18])
    r = 5
    for p in g['prizes']:
        put(ps, r, 1, p['label'])
        put(ps, r, 2, p['x'], X)
        put(ps, r, 3, p['count'], NUM)
        put(ps, r, 4, f'=C{r}/Summary!$B$4', '0.0000%')
        put(ps, r, 5, f'=1/D{r}', '#,##0.0')
        put(ps, r, 6, f'=B{r}*D{r}', PCT)
        r += 1
    put(ps, r, 1, 'Total', total=True)
    put(ps, r, 2, '', total=True)
    put(ps, r, 3, f'=SUM(C5:C{r - 1})', NUM, total=True)
    put(ps, r, 4, f'=SUM(D5:D{r - 1})', '0.0000%', total=True)
    put(ps, r, 5, f'=1/D{r}', '#,##0.00', total=True)
    put(ps, r, 6, f'=SUM(F5:F{r - 1})', PCT, total=True)

    vs = sheet(wb, 'Verification', 'Monte Carlo check', 'Cards drawn through the same ticket mapping the RGS uses')
    facts(vs, 4, [
        ('Cards simulated', g['mc']['rounds'], NUM),
        ('Simulated RTP', g['mc']['rtp'], PCT),
        ('Exact RTP', "='Prize series'!F" + str(5 + len(g['prizes'])), PCT),
        ('z-score', g['mc']['z'], '0.00'),
        ('Result', '=IF(ABS(B7)<3.29,"PASS","CHECK")', None),
    ])


# ------------------------------------------------------------------ originals
def crash(wb, g, when):
    ws = sheet(wb, 'Summary', 'Crash: PAR sheet', f'Slotzi Originals · generated {when}')
    end = facts(ws, 4, [
        ('House edge', g['houseEdge'], PCT2),
        ('RTP (any cash-out target)', '=1-B4', PCT2),
        ('Instant bust (below 1.01×)', g['instantBust'], '0.000%'),
        ('Max multiplier', g['maxX'], X),
        ('Std dev at a 2× target', g['sdAt2'], '0.00'),
    ])
    note(ws, end + 1, 'The crash point comes from a 32-bit provably fair number; every target returns the same RTP.')
    ss = sheet(wb, 'Targets', 'Cash-out targets', 'Win chance and RTP for each auto cash-out target, with a Monte Carlo check')
    header(ss, 4, ['Target ×', 'Win chance', 'RTP', 'MC rounds', 'MC RTP', 'z', 'MC check'], [12, 14, 12, 14, 12, 8, 11])
    r = 5
    for s, m in zip(g['strategies'], g['mc']):
        put(ss, r, 1, s['target'], '#,##0.00')
        put(ss, r, 2, s['winChance'], '0.0000%')
        put(ss, r, 3, f'=A{r}*B{r}', PCT)
        put(ss, r, 4, m['rounds'], NUM)
        put(ss, r, 5, m['rtp'], PCT)
        put(ss, r, 6, m['z'], '0.00')
        put(ss, r, 7, f'=IF(ABS(F{r})<3.29,"PASS","CHECK")')
        r += 1


def boards(wb, g, when, label):
    ws = sheet(wb, 'Summary', f"{g['name']}: PAR sheet", f'Slotzi Originals · generated {when}')
    rtps = [c['exact']['rtp'] for c in g['configs']]
    n = len(g['configs'])
    end = facts(ws, 4, [
        (f'{label}s', n, NUM),
        ('Lowest RTP', f"=MIN('{label}s'!B5:B{4 + n})", PCT),
        ('Highest RTP', f"=MAX('{label}s'!B5:B{4 + n})", PCT),
        ('Max win', f"=MAX('{label}s'!E5:E{4 + n})", X),
    ])
    note(ws, end + 1, 'Exact RTP for each layout from its paytable and the exact chance of every slot.')
    cs = sheet(wb, f'{label}s', f'{label}s', 'Exact maths per layout, with a Monte Carlo check')
    header(cs, 4, ['Layout', 'RTP', 'Hit rate', 'Std dev', 'Max ×', 'MC rounds', 'MC RTP', 'z', 'MC check'], [24, 11, 11, 10, 11, 12, 11, 8, 11])
    r = 5
    for c in g['configs']:
        put(cs, r, 1, c['config'])
        put(cs, r, 2, c['exact']['rtp'], PCT)
        put(cs, r, 3, c['exact']['hitRate'], PCT2)
        put(cs, r, 4, c['exact']['sd'], '0.00')
        put(cs, r, 5, c['exact']['maxX'], '#,##0.##')
        put(cs, r, 6, c['mc']['rounds'], NUM)
        put(cs, r, 7, c['mc']['rtp'], PCT)
        put(cs, r, 8, c['mc']['z'], '0.00')
        put(cs, r, 9, f'=IF(ABS(H{r})<3.29,"PASS","CHECK")')
        r += 1
    pt = sheet(wb, 'Paytables', 'Paytables', 'Multiplier on every slot / segment, left to right')
    width = max(len(c['table']) for c in g['configs'])
    header(pt, 4, ['Layout'] + [str(i + 1) for i in range(width)], [24] + [8] * width)
    r = 5
    for c in g['configs']:
        put(pt, r, 1, c['config'])
        for i, x in enumerate(c['table']):
            put(pt, r, 2 + i, x, '#,##0.##')
        r += 1


def chicken(wb, g, when):
    ws = sheet(wb, 'Summary', 'Chicken: PAR sheet', f'Slotzi Originals · generated {when}')
    rows = []
    for d in g['difficulties']:
        rtps = [l['rtp'] for l in d['ladder']]
        rows.append((f"{d['difficulty'].title()}: lanes / cars", f"{d['lanes']} lanes · {d['cars']} cars", None))
        rows.append((f"{d['difficulty'].title()}: RTP range", f'{min(rtps) * 100:.2f}% – {max(rtps) * 100:.2f}%', None))
    end = facts(ws, 4, rows)
    note(ws, end + 1, 'RTP for each cash-out lane = multiplier × chance of crossing that many lanes.')
    for d in g['difficulties']:
        ls = sheet(wb, d['difficulty'].title(), f"{d['difficulty'].title()} ladder", f"{d['cars']} cars · {d['lanes']} lanes · {d['rounds']:,} simulated rounds")
        header(ls, 4, ['Cash out after lane', 'Multiplier', 'Chance to get there', 'RTP', 'MC RTP', 'z', 'MC check'], [20, 12, 18, 11, 11, 8, 11])
        r = 5
        for l, m in zip(d['ladder'], d['mc']):
            put(ls, r, 1, l['lane'], NUM)
            put(ls, r, 2, l['x'], X)
            put(ls, r, 3, l['survive'], '0.0000%')
            put(ls, r, 4, f'=B{r}*C{r}', PCT)
            put(ls, r, 5, m['rtp'], PCT)
            put(ls, r, 6, m['z'], '0.00')
            put(ls, r, 7, f'=IF(ABS(F{r})<3.29,"PASS","CHECK")')
            r += 1


# ------------------------------------------------------------------ blackjack
def blackjack(wb, g, when):
    ws = sheet(wb, 'Summary', 'Blackjack: PAR sheet', f'Slotzi Originals · generated {when}')
    ref = g['reference']
    end = facts(ws, 4, [
        ('Return to player (basic strategy)', ref['rtp'], PCT2),
        ('House edge', '=1-B4', PCT2),
        ('Return per unit staked (doubles, splits)', ref['perUnitStaked'], PCT2),
        ('Average total stake per hand', ref['avgStake'], '0.000"× bet"'),
        ('Standard deviation per hand', ref['sd'], '0.000'),
        ('Perfect Pairs RTP', "='Side bets'!D8", PCT),
        ('21+3 RTP', "='Side bets'!D16", PCT),
        ('Max return in one round', g['maxWinX'], X),
    ])
    end = note(ws, end + 1, f"Main game: simulated over {ref['hands']:,} hands with basic strategy (tools/math/blackjack/sim.c), ± {ref['ci'] * 100:.3f}%.")
    note(ws, end, 'Side bets: exact, by counting every possible draw from a fresh 8-deck shoe.')

    rs = sheet(wb, 'Rules', 'Rules', 'As dealt by the RGS')
    header(rs, 4, ['Rule', 'Setting'], [26, 56])
    r = 5
    for k, v in g['rules']:
        put(rs, r, 1, k)
        put(rs, r, 2, v)
        rs.cell(row=r, column=2).alignment = Alignment(horizontal='left')
        r += 1

    hs = sheet(wb, 'Main game', 'Main game (basic strategy)', 'Outcome rates per hand')
    header(hs, 4, ['Measure', 'Value'], [34, 14])
    r = 5
    for label, key in [('Hands won', 'won'), ('Hands lost', 'lost'), ('Hands pushed', 'pushed'), ('Player blackjack', 'playerBj'), ('Dealer blackjack (peeked)', 'dealerBj'), ('Split taken', 'split'), ('Hands doubled', 'doubled'), ('Player busts', 'playerBust'), ('Dealer busts (when it plays)', 'dealerBust')]:
        put(hs, r, 1, label)
        put(hs, r, 2, ref[key], PCT2)
        r += 1
    put(hs, r, 1, 'Won + lost + pushed', total=True)
    put(hs, r, 2, '=B5+B6+B7', PCT2, total=True)

    sb = sheet(wb, 'Side bets', 'Side bets (8 decks, exact)', 'RTP contribution = probability × (pays + 1 returned stake)')
    header(sb, 4, ['Perfect Pairs', 'Pays (to 1)', 'Probability', 'RTP contribution'], [30, 13, 14, 18])
    r = 5
    for h in g['perfectPairs']['hands']:
        put(sb, r, 1, h['hand'])
        put(sb, r, 2, h['pays'], NUM)
        put(sb, r, 3, h['p'], '0.0000%')
        put(sb, r, 4, f'=C{r}*(B{r}+1)', PCT)
        r += 1
    put(sb, r, 1, 'Total', total=True)
    put(sb, r, 2, '', total=True)
    put(sb, r, 3, f'=SUM(C5:C{r - 1})', '0.0000%', total=True)
    put(sb, r, 4, f'=SUM(D5:D{r - 1})', PCT, total=True)  # D8
    r += 2
    hr = r
    for i, c in enumerate(['21+3', 'Pays (to 1)', 'Probability', 'RTP contribution'], start=1):
        cell = sb.cell(row=hr, column=i, value=c)
        cell.font = HEAD
        cell.fill = HEAD_FILL
        cell.alignment = Alignment(horizontal='left' if i == 1 else 'right')
    r += 1
    first = r
    for h in g['t21']['hands']:
        put(sb, r, 1, h['hand'])
        put(sb, r, 2, h['pays'], NUM)
        put(sb, r, 3, h['p'], '0.0000%')
        put(sb, r, 4, f'=C{r}*(B{r}+1)', PCT)
        r += 1
    put(sb, r, 1, 'Total', total=True)
    put(sb, r, 2, '', total=True)
    put(sb, r, 3, f'=SUM(C{first}:C{r - 1})', '0.0000%', total=True)
    put(sb, r, 4, f'=SUM(D{first}:D{r - 1})', PCT, total=True)  # D16
    assert r == 16, r

    vs = sheet(wb, 'Verification', 'Engine check', 'Hands played through the RGS rules engine with basic strategy')
    m = g['engineMc']
    facts(vs, 4, [
        ('Hands simulated', m['hands'], NUM),
        ('Simulated RTP', m['rtp'], PCT2),
        ('Standard error', m['se'], '0.000%'),
        ('Reference RTP (3bn hands)', ref['rtp'], PCT2),
        ('z-score', '=(B5-B7)/B6', '0.00'),
        ('Result', '=IF(ABS(B8)<3.29,"PASS","CHECK")', None),
    ])


def main():
    d = json.load(open(SRC))
    when = datetime.fromisoformat(d['generatedAt'].replace('Z', '+00:00')).strftime('%d %b %Y')
    os.makedirs(OUT, exist_ok=True)
    made = []
    for g in d['games']:
        wb = Workbook()
        wb.remove(wb.active)
        k = g['kind']
        if k == 'slot':
            slot(wb, g, when)
        elif k == 'scratch':
            scratch(wb, g, when)
        elif k == 'table':
            blackjack(wb, g, when)
        elif g['id'] == 'crash':
            crash(wb, g, when)
        elif g['id'] == 'plinko':
            boards(wb, g, when, 'Board')
        elif g['id'] == 'wheel':
            boards(wb, g, when, 'Layout')
        elif g['id'] == 'dice':
            boards(wb, g, when, 'Chance')
        elif g['id'] == 'coinflip':
            boards(wb, g, when, 'Choice')
        elif g['id'] in ('roulette', 'craps'):
            boards(wb, g, when, 'Bet')
        elif g['id'] == 'chicken':
            chicken(wb, g, when)
        else:
            continue
        for ws in wb.worksheets:
            ws.freeze_panes = 'A5' if ws.max_row > 6 else None
        path = os.path.join(OUT, f"{g['id']}.xlsx")
        wb.save(path)
        made.append(path)
    shutil.copy(SRC, os.path.join(OUT, 'par.json'))
    print('\n'.join(made))


def pack():
    """after recalculation: the workbooks travel as base64 in one JSON (static hosts that only serve web types)"""
    import base64
    books = {}
    for f in sorted(os.listdir(OUT)):
        if f.endswith('.xlsx'):
            books[f[:-5]] = base64.b64encode(open(os.path.join(OUT, f), 'rb').read()).decode()
            os.remove(os.path.join(OUT, f))
    json.dump(books, open(os.path.join(OUT, 'workbooks.json'), 'w'))
    print(f'packed {len(books)} workbooks')


if __name__ == '__main__':
    sys.exit(pack() if '--pack' in sys.argv else main())
