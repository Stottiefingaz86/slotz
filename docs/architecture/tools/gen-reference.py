#!/usr/bin/env python3
"""Regenerate docs/architecture/reference/{api,database,emails}.md from the code.

Run from the repo root:  python3 docs/architecture/tools/gen-reference.py
It reads dispatch.ts (API), types.ts + packs.ts + store.ts (database), emails.ts (emails) and the doc comment above
each platform function. Standard library only: no install, no network."""
import json, os, re, sys, tempfile
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
ARCH = tempfile.mkdtemp()

# ---------------------------------------------------------------- API: dispatch.ts
import re, json
src = open('packages/platform/src/dispatch.ts').read()
lines = src.split('\n')
acc = re.search(r"const ACCOUNT_ONLY = new Set\(\[([^\]]*)\]", src).group(1)
account_only = set(re.findall(r"'([^']+)'", acc))
maint = set(re.findall(r"'([^']+)'", re.search(r"LOBBY_READ_IN_MAINTENANCE = new Set\(\[([^\]]*)\]", src).group(1)))
out = {}
for scope in ['game', 'lobby', 'admin']:
    start = next(i for i, l in enumerate(lines) if re.match(rf"const {scope}: Record<string, Handler", l))
    entries = []; doc = []
    i = start + 1
    while i < len(lines):
        l = lines[i]
        if l.startswith('};'): break
        m = re.match(r"^  (?:async )?([a-zA-Z0-9_]+)(?::\s*(.*)|\((.*))$", l)
        if l.startswith('  /**'):
            d = l.strip()
            while '*/' not in d and i + 1 < len(lines):
                i += 1; d += ' ' + lines[i].strip()
            doc = [re.sub(r'\s*\*\s*', ' ', d.replace('/**', '').replace('*/', '')).strip()]
        elif l.startswith('  //'):
            doc = [l.strip()[2:].strip()]
        elif m:
            name, rest = m.group(1), (m.group(2) or m.group(3) or '')
            perm = re.match(r"A\('([^']+)'", rest)
            calls = re.findall(r"p\.([a-zA-Z0-9_]+)\(", rest)
            # look ahead a few lines for the platform call on multi-line handlers
            j = i + 1
            while not calls and j < min(len(lines), i + 25) and not re.match(r"^  [a-zA-Z/]", lines[j]):
                calls = re.findall(r"p\.([a-zA-Z0-9_]+)\(", lines[j]); j += 1
            entries.append({'name': name, 'perm': perm.group(1) if perm else None, 'calls': calls[:1], 'doc': ' '.join(doc)})
            doc = []
        i += 1
    out[scope] = entries
for e in out['lobby']:
    e['account'] = e['name'] in account_only
    e['maint'] = e['name'] in maint
json.dump(out, open(ARCH + '/api.json', 'w'), indent=1)
print({k: len(v) for k, v in out.items()}, len(account_only))

# ---------------------------------------------------------------- notes for API calls from each platform function's doc comment
src = open('packages/platform/src/platform.ts').read().split('\n')
docs = {}
for i, l in enumerate(src):
    m = re.match(r"^  (?:private |public |static )*(?:async )?([a-zA-Z0-9_]+)\s*(?:<[^>]*>)?\(", l)
    if not m or m.group(1) in docs: continue
    j = i - 1; block = []
    if j >= 0 and src[j].strip().endswith('*/'):
        while j >= 0:
            block.insert(0, src[j].strip())
            if src[j].strip().startswith('/**'): break
            j -= 1
        d = re.sub(r'^/\*\*\s*|\s*\*/$', '', ' '.join(block))
        docs[m.group(1)] = re.sub(r'\s*\*\s+', ' ', d).strip()
    elif j >= 0 and src[j].strip().startswith('//'):
        docs[m.group(1)] = src[j].strip()[2:].strip()
api = json.load(open(ARCH + '/api.json'))
for scope in api:
    for e in api[scope]:
        if not e['doc'] and e['calls'] and e['calls'][0] in docs: e['doc'] = docs[e['calls'][0]]
json.dump(api, open(ARCH + '/api.json', 'w'))

api = json.load(open(ARCH + '/api.json'))
def esc(s): return (s or '').replace('|', '\\|').replace('\n', ' ')
L = []
L.append('# API reference (generated from the code)\n')
L.append('Every call our own web apps make. Generated from `packages/platform/src/dispatch.ts` by `docs/architecture/tools/gen-reference.py`; re-run it after changing the API.\n')
L.append('**Transport:** `POST /api/{scope}/{method}` with a JSON body. Answers are `{ "data": … }` on success, or `{ "error": CODE, "message": "…" }` with an HTTP status (see [Errors](#errors)). The browser demo calls the same functions in-process (no network).\n')
L.append('**Who can call what**')
L.append('- `game`: the game clients, with a game session id (`session`) from `lobby.launch`. Every call on one session runs under a lock, so two requests on a session never interleave.')
L.append('- `lobby`: the site. A signed-in player sends `X-Player-Token`; the server pins the call to that account whatever `playerId` the body says. Calls marked **account** need a signed-in player (they move money or change an account); unmarked calls also serve guests (fun play). While the casino is in maintenance only calls marked **maint** answer.')
L.append('- `admin`: the back office, with `Authorization: Bearer <staff token>`. The **permission** column is checked against the staff member\'s role (see [roles](#staff-roles-and-permissions)). `login`, `passkeyLogin*`, `needsSetup` and `setupOwner` need no token (the last two are refused on a production server).')
L.append('- Operators (B2B) use the separate signed REST API at `/v1/*`: see `sdk/INTEGRATION.md`.\n')
L.append(f"Totals: {len(api['game'])} game calls, {len(api['lobby'])} lobby calls, {len(api['admin'])} back office calls.\n")
for scope, title in [('game', 'Game calls (`/api/game/…`)'), ('lobby', 'Site calls (`/api/lobby/…`)'), ('admin', 'Back office calls (`/api/admin/…`)')]:
    L.append(f'## {title}\n')
    if scope == 'admin':
        L.append('| Call | Permission | Runs | Notes |\n|---|---|---|---|')
        for e in api[scope]:
            L.append(f"| `{e['name']}` | {e['perm'] or 'signed-in staff'} | {('`' + e['calls'][0] + '`') if e['calls'] else ''} | {esc(e['doc'])} |")
    elif scope == 'lobby':
        L.append('| Call | Access | Runs | Notes |\n|---|---|---|---|')
        for e in api[scope]:
            acc = ', '.join(x for x in ['**account**' if e['account'] else '', '**maint**' if e['maint'] else ''] if x) or 'anyone'
            L.append(f"| `{e['name']}` | {acc} | {('`' + e['calls'][0] + '`') if e['calls'] else ''} | {esc(e['doc'])} |")
    else:
        L.append('| Call | Runs | Notes |\n|---|---|---|')
        for e in api[scope]:
            L.append(f"| `{e['name']}` | {('`' + e['calls'][0] + '`') if e['calls'] else ''} | {esc(e['doc'])} |")
    L.append('')
L.append('## Staff roles and permissions\n')
L.append('From `ROLE_PERMS` in `packages/platform/src/platform.ts`.\n')
L.append('| Role | read | operators:write | games:write | players:write | wallet:adjust | admins:write | settings:write | rgs:write | marketing:write |\n|---|---|---|---|---|---|---|---|---|---|')
_rp = open('packages/platform/src/platform.ts').read()
_rp = _rp[_rp.index('const ROLE_PERMS'):]
_rp = _rp[:_rp.index('};')]
roles = {m.group(1): ' '.join(re.findall(r"'([\w:]+)'", m.group(2))) for m in re.finditer(r"^  (\w+): \[([^\]]*)\]", _rp, re.M)}
cols = 'read operators:write games:write players:write wallet:adjust admins:write settings:write rgs:write marketing:write'.split()
for r, ps in roles.items():
    L.append(f"| {r} | " + ' | '.join('✓' if c in ps.split() else '' for c in cols) + ' |')
L.append('\n## Errors\n')
L.append('| Code | HTTP | Meaning |\n|---|---|---|')
for c, h, m in [('INVALID_SESSION', 401, 'game session unknown or expired'), ('UNAUTHORIZED', 401, 'sign in needed / token invalid'), ('BAD_SIGNATURE', 401, 'operator API signature wrong'), ('TFA_REQUIRED', 401, '2-step code needed'), ('REAUTH_REQUIRED', 401, 'sign in again for this action'), ('FORBIDDEN', 403, 'not allowed (role, country, closed feature)'), ('NOT_FOUND', 404, 'no such call or record'), ('INSUFFICIENT_FUNDS', 402, 'balance too low'), ('LIMIT_EXCEEDED', 422, 'stake or payout over a limit'), ('GAME_DISABLED', 423, 'game switched off'), ('PLAYER_BLOCKED', 423, 'account blocked'), ('OPERATOR_SUSPENDED', 423, 'operator suspended'), ('BAD_REQUEST', 400, 'invalid input (message says what)'), ('RATE_LIMITED', 429, 'too many requests from this address'), ('WALLET_ERROR', 502, "an operator's wallet failed"), ('MAINTENANCE', 503, 'casino closed for maintenance'), ('INTERNAL', 500, 'unexpected error (reported to Sentry)')]:
    L.append(f'| `{c}` | {h} | {m} |')
open('docs/architecture/reference/api.md', 'w').write('\n'.join(L) + '\n')
print(len(L))

# ---------------------------------------------------------------- database: types.ts, packs.ts, store.ts
t = open('packages/platform/src/types.ts').read() + '\n' + open('packages/platform/src/packs.ts').read()
colls = re.findall(r"^  (\w+): (\w+);$", t[t.index('export interface Collections'):t.index('export type Coll =')], re.M)
def iface(name):
    m = re.search(rf"^export (?:interface {name}\b[^{{]*|type {name}\s*=\s*)\{{", t, re.M)
    if not m:
        return None
    i = m.end(); depth = 1; j = i
    while depth and j < len(t):
        if t[j] == '{': depth += 1
        elif t[j] == '}': depth -= 1
        j += 1
    body = t[i:j-1]
    # top-level fields only
    fields = []; doc = ''; d = 0; buf = ''
    lines = body.split('\n')
    k = 0
    while k < len(lines):
        l = lines[k]; s = l.strip()
        if d == 0 and s.startswith('/**'):
            dd = s
            while '*/' not in dd and k + 1 < len(lines):
                k += 1; dd += ' ' + lines[k].strip()
            doc = re.sub(r'\s*\*\s*', ' ', dd.replace('/**', '').replace('*/', '')).strip()
        elif d == 0 and s.startswith('//'):
            doc = s[2:].strip()
        elif d == 0 and re.match(r"^(readonly )?[\w]+\??:", s):
            m2 = re.match(r"^(?:readonly )?([\w]+)(\??):\s*(.*)$", s)
            typ = m2.group(3)
            # gather multi-line types
            dd = typ.count('{') - typ.count('}')
            while dd > 0 and k + 1 < len(lines):
                k += 1; typ += ' ' + lines[k].strip(); dd = typ.count('{') - typ.count('}')
            fields.append({'name': m2.group(1), 'opt': m2.group(2) == '?', 'type': re.sub(r'\s+', ' ', typ.rstrip(';'))[:160], 'doc': doc})
            doc = ''
        k += 1
    # heading doc of the interface
    pre = t[:m.start()].rstrip()
    hd = ''
    if pre.endswith('*/'):
        hd = pre[pre.rindex('/**'):]
        hd = re.sub(r'\s*\*\s*', ' ', hd.replace('/**', '').replace('*/', '')).strip()
    return {'doc': hd, 'fields': fields}
out = {}
for c, ty in colls:
    out[c] = {'type': ty, **(iface(ty) or {'doc': '', 'fields': []})}
json.dump(out, open(ARCH + '/db.json', 'w'), indent=1)
print(len(out), [(c, len(v['fields'])) for c, v in out.items() if len(v['fields']) == 0])
db = json.load(open(ARCH + '/db.json'))
sk = dict(re.findall(r"^  (\w+): '(\w+)',$", open('packages/platform/src/store.ts').read(), re.M))
text_sk = {'games', 'seeds', 'accounts', 'stats', 'settings', 'heads', 'recons', 'affLogins'}
INDEXED = ['operatorId', 'playerId', 'gameId', 'status', 'day', 'roundId', 'campaignId']
AREA = {
 'Money and play': ['accounts', 'txs', 'ledger', 'rounds', 'sessions', 'seeds', 'freeRounds', 'payments', 'cashRequests', 'stats', 'recons'],
 'Sportsbook': ['sportsBets', 'sportsHist'],
 'Players and security': ['players', 'creds', 'devices', 'profiles', 'events'],
 'Staff and system': ['admins', 'adminSessions', 'audit', 'settings', 'heads', 'alerts', 'operators', 'hooks', 'games'],
 'Rewards and social': ['packs', 'packOpens', 'tourEntries', 'rains', 'raffles', 'raffleEntries', 'chatLines', 'messages'],
 'Marketing and analytics': ['visitors', 'links', 'spend', 'mails', 'cxSignals', 'surveyAnswers', 'affLogins'],
}
missing = [c for c in db if not any(c in v for v in AREA.values())]
assert not missing, missing
def esc(s): return (s or '').replace('|', '\\|').replace('\n', ' ')
L = ['# Database reference (generated from the code)\n',
     'Every table, its fields and what they mean. Generated from the record types in `packages/platform/src/types.ts` (and `packs.ts`) by `docs/architecture/tools/gen-reference.py`. How the tables are stored, indexed and locked is in [../03-database.md](../03-database.md).\n',
     f'{len(db)} tables. Every table has the same physical columns in Postgres: `id` (text, primary key), `sk` (the sort key below), the seven indexed columns ({", ".join("`"+k+"`" for k in INDEXED)}: filled when the record has that field) and `doc` (JSONB, the whole record). The fields below live inside `doc`.\n',
     'Money is stored in **micros**: 1 unit of a currency = 1,000,000 (so $2.50 is `2500000`). Times are epoch milliseconds (UTC) unless the field says otherwise.\n']
L.append('## Contents\n')
for a, cs in AREA.items():
    L.append(f'- **{a}:** ' + ', '.join(f'[`{c}`](#{c.lower()})' for c in cs))
L.append('')
for a, cs in AREA.items():
    L.append(f'## {a}\n')
    for c in cs:
        d = db[c]
        L.append(f'### {c}\n')
        if d['doc']: L.append(d['doc'] + '\n')
        idx = [f['name'] for f in d['fields'] if f['name'] in INDEXED]
        L.append(f"- Record type: `{d['type']}`")
        L.append(f"- Sort key (`sk`): `{sk.get(c, '?')}` ({'text' if c in text_sk else 'number'}); lists are ordered and ranged on it")
        if idx: L.append(f"- Indexed columns in use: {', '.join('`'+i+'`' for i in idx)}")
        if c in ('ledger', 'audit'): L.append('- **Append-only:** a database trigger refuses UPDATE and DELETE; each entry carries the previous entry\'s hash (`prev`, `hash`)')
        L.append('')
        if d['fields']:
            L.append('| Field | Type | Meaning |\n|---|---|---|')
            for f in d['fields']:
                L.append(f"| `{f['name']}`{'?' if f['opt'] else ''} | `{esc(f['type'])[:110]}` | {esc(f['doc'])} |")
        L.append('')
open('docs/architecture/reference/database.md', 'w').write('\n'.join(L) + '\n')
print('ok', sum(len(d['fields']) for d in db.values()), 'fields')

# ---------------------------------------------------------------- emails: emails.ts, and which platform function sends each
em = open('packages/platform/src/emails.ts').read()
defs = re.findall(r"id: '([a-z0-9-]+)', group: '([^']+)', name: '((?:[^'\\]|\\.|’)+)', when: '((?:[^'\\]|\\.)+)', cat: '(\w+)'(, locked: true)?", em)
meth = []; cur = '?'
for l in src:
    m = re.match(r"^  (?:private |public |static )*(?:async )?([a-zA-Z0-9_]+)\s*(?:<[^>]*>)?\(", l)
    if m and not l.strip().startswith(('if', 'for', 'while', 'return')): cur = m.group(1)
    meth.append(cur)
FIX = {'deposit': ['mailOnEvent (deposit.made)'], 'feature-bet-stacks': ['announceFeature'], 'game-launch': ['announceLaunch (reminders job → gameLaunches)']}
CAT = {'account': 'Account (always sent)', 'money': 'Money (always sent)', 'partner': 'Partner (always sent)', 'rewards': 'Rewards and VIP', 'tours': 'Tournaments', 'boosts': 'Supercharges', 'news': 'Tips and news', 'social': 'Chat mentions'}
L = ['# Emails reference (generated from the code)\n',
 'Every email the casino sends, when it goes and which code sends it. From `EMAILS` in `packages/platform/src/emails.ts`. How sending works (providers, tracking, unsubscribe, preferences) is in [../09-emails-and-notifications.md](../09-emails-and-notifications.md).\n',
 "**Category** decides whether a player can turn it off (Settings → Emails). Account, money and partner emails always go. **Locked** emails can't be switched off by staff either (sign-in codes). Staff can reword or switch off the rest in Marketing → Emails.\n",
 f'{len(defs)} emails.\n', '| Email (id) | Group | Sent when | Category | Locked | Sent from (code) |', '|---|---|---|---|---|---|']
for d in defs:
    hits = FIX.get(d[0]) or sorted({meth[i] for i, l in enumerate(src) if re.search(rf"['`]{re.escape(d[0])}['`]", l)})
    L.append(f"| {d[2].replace('|','')} (`{d[0]}`) | {d[1]} | {d[3].replace('|','')} | {CAT[d[4]]} | {'yes' if d[5] else ''} | {', '.join('`'+s+'`' for s in hits)} |")
open('docs/architecture/reference/emails.md', 'w').write('\n'.join(L) + '\n')
print('reference docs regenerated: api.md, database.md, emails.md')
