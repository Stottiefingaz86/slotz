/**
 * Back office: Developers (credentials, integration pack, webhooks, API reference
 * with a live console) and Media (marketing packs per game).
 */
import { API_ENDPOINTS, API_GROUPS, WALLET_CALLS, WEBHOOK_EVENT_DOCS, type ApiEndpoint } from '../../../packages/platform/src/apiSpec.js';
import type { PlatformClient } from '../../../packages/platform/src/client.js';
import type { GameEntry, HookDelivery, Operator } from '../../../packages/platform/src/types.js';
import { $, $$, ago, errMsg, esc, modal, mult, pct, toast } from './ui.js';
import { saveBlob, zip, type ZipEntry } from './zip.js';

export interface Ctx {
  api: PlatformClient;
  call: <T = any>(method: string, args?: Record<string, unknown>) => Promise<T>;
  can: (perm: string) => boolean;
  operators: () => Operator[];
  games: () => GameEntry[];
  title: (t: string) => void;
  page: (html: string) => void;
  icon: (k: string) => string;
}

const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'brand';
const kb = (b: number) => (b >= 1_048_576 ? `${(b / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** the RGS address an operator calls */
const baseUrl = (c: Ctx) => (c.api.kind === 'server' ? location.origin : 'https://rgs.slotzi.io');

async function copy(text: string, what = 'Copied') {
  try {
    await navigator.clipboard.writeText(text);
    toast(what, 'ok');
  } catch {
    toast('Copy is blocked here: select the text instead', 'err');
  }
}

// ------------------------------------------------------------------ code samples

/** JSON as a JS object literal */
const js = (v: unknown) => JSON.stringify(v ?? {}, null, 2).replace(/"([A-Za-z_]\w*)":/g, '$1:').replace(/"/g, "'");

/** JSON as a PHP array */
function php(v: unknown, ind = ''): string {
  if (Array.isArray(v)) return `[${v.map((x) => php(x, ind)).join(', ')}]`;
  if (v && typeof v === 'object') {
    const inner = ind + '    ';
    return `[\n${Object.entries(v).map(([k, x]) => `${inner}'${k}' => ${php(x, inner)}`).join(',\n')},\n${ind}]`;
  }
  return typeof v === 'string' ? `'${v}'` : String(v);
}

const EX = { round: 'rnd_7f3a91c2b04e', player: '88123', grant: 'fr_1c9e04a7b2', delivery: 'wh_51a0c39e7d42' };

function tsSample(e: ApiEndpoint) {
  const b = e.body;
  const m: Record<string, string> = {
    createSession: `const { launchUrl } = await slotzi.sessions.create(${js(b)});`,
    listGames: `const games = await slotzi.games.list();`,
    getRound: `const { round, replayUrl, verify } = await slotzi.rounds.get('${EX.round}');`,
    playerRounds: `const rounds = await slotzi.rounds.forPlayer('${EX.player}', 50);`,
    dailyReport: `const rows = await slotzi.reports.daily('${daysAgo(7)}', '${today()}');`,
    settlements: `let cursor = 0; // keep it in your database\nfor await (const s of slotzi.settlements.stream(cursor)) {\n  // s.type, s.amount, s.currency, s.playerId, s.roundId\n  cursor = s.seq;\n}`,
    transactions: `const txs = await slotzi.transactions.forDay('${daysAgo(1)}');`,
    sendReconciliation: `const { status, diffs } = await slotzi.reconciliation.send('${daysAgo(1)}', myTransactions);`,
    getReconciliation: `const rec = await slotzi.reconciliation.get('${daysAgo(1)}');`,
    grantFreeRounds: `const grant = await slotzi.freeRounds.grant(${js(b)});`,
    listFreeRounds: `const grants = await slotzi.freeRounds.list({ playerId: '${EX.player}' });`,
    cancelFreeRounds: `await slotzi.freeRounds.cancel('${EX.grant}');`,
    getWebhook: `const hook = await slotzi.webhook.get();`,
    setWebhook: `await slotzi.webhook.set('https://casino.example/hooks/slotzi', ['round.settled', 'freerounds.used']);`,
    testWebhook: `const delivery = await slotzi.webhook.test();`,
    webhookDeliveries: `const deliveries = await slotzi.webhook.deliveries(100);`,
    resendDelivery: `await slotzi.webhook.resend('${EX.delivery}');`,
  };
  return `import { SlotziClient } from '@slotzi/operator-sdk';\nconst slotzi = new SlotziClient({ baseUrl: process.env.SLOTZI_URL!, operatorId: process.env.SLOTZI_OPERATOR!, secret: process.env.SLOTZI_SECRET! });\n\n${m[e.id] ?? ''}`;
}

function phpSample(e: ApiEndpoint) {
  const b = e.body;
  const m: Record<string, string> = {
    createSession: `$s = $slotzi->createSession(${php(b)});\nheader('Location: ' . $s['launchUrl']);`,
    listGames: `$games = $slotzi->listGames();`,
    getRound: `$r = $slotzi->getRound('${EX.round}');`,
    playerRounds: `$rounds = $slotzi->playerRounds('${EX.player}', 50);`,
    dailyReport: `$rows = $slotzi->dailyReport('${daysAgo(7)}', '${today()}');`,
    settlements: `$page = $slotzi->settlementsSince($cursor);   // keep $page['next'] as your cursor\nforeach ($page['settlements'] as $s) { /* $s['type'], $s['amount'], $s['playerId'] */ }`,
    transactions: `$txs = $slotzi->transactionsForDay('${daysAgo(1)}');`,
    sendReconciliation: `$rec = $slotzi->sendReconciliation('${daysAgo(1)}', $myTransactions);`,
    getReconciliation: `$rec = $slotzi->getReconciliation('${daysAgo(1)}');`,
    grantFreeRounds: `$grant = $slotzi->grantFreeRounds(${php(b)});`,
    listFreeRounds: `$grants = $slotzi->listFreeRounds(['playerId' => '${EX.player}']);`,
    cancelFreeRounds: `$slotzi->cancelFreeRounds('${EX.grant}');`,
    getWebhook: `$hook = $slotzi->getWebhook();`,
    setWebhook: `$slotzi->setWebhook('https://casino.example/hooks/slotzi', ['round.settled', 'freerounds.used']);`,
    testWebhook: `$delivery = $slotzi->testWebhook();`,
    webhookDeliveries: `$deliveries = $slotzi->webhookDeliveries(100);`,
    resendDelivery: `$slotzi->resendDelivery('${EX.delivery}');`,
  };
  return `require 'slotzi-sdk-php/src/SlotziClient.php';\n$slotzi = new \\Slotzi\\SlotziClient(getenv('SLOTZI_URL'), getenv('SLOTZI_OPERATOR'), getenv('SLOTZI_SECRET'));\n\n${m[e.id] ?? ''}`;
}

/** the example path and query for an endpoint */
function exampleTarget(e: ApiEndpoint) {
  const path = e.path.replace('{roundId}', EX.round).replace('{playerId}', EX.player).replace('{grantId}', EX.grant).replace('{deliveryId}', EX.delivery);
  const q: Record<string, string> = { day: daysAgo(1), from: daysAgo(7), to: today(), after: '0', limit: '20', playerId: EX.player };
  const qs = e.params.filter((p) => p.in === 'query' && (p.required || ['after', 'limit'].includes(p.name))).map((p) => `${p.name}=${encodeURIComponent(q[p.name] ?? '')}`);
  return path + (qs.length ? `?${qs.join('&')}` : '');
}

function curlSample(e: ApiEndpoint, opId: string, base: string) {
  const target = exampleTarget(e);
  const bodyless = e.method === 'GET' || e.method === 'DELETE';
  const body = JSON.stringify(e.body ?? {});
  return [
    `TS=$(date +%s000)`,
    bodyless ? `PAYLOAD='${target}'` : `PAYLOAD='${body}'`,
    `SIG=$(printf '%s' "$TS.$PAYLOAD" | openssl dgst -sha256 -hmac "$SLOTZI_SECRET" | sed 's/^.* //')`,
    `curl -X ${e.method} "${base}${target}" \\`,
    `  -H "Content-Type: application/json" -H "X-Operator-Id: ${opId}" \\`,
    `  -H "X-Timestamp: $TS" -H "X-Signature: $SIG"${bodyless ? '' : ' \\\n  -d "$PAYLOAD"'}`,
  ].join('\n');
}

// ------------------------------------------------------------------ integration pack

type SdkFiles = { version: string; builtAt: string; files: Record<string, string> };
let sdkFiles: SdkFiles | undefined;
const loadSdk = async () => (sdkFiles ??= (await (await fetch('../dev/sdk-files.json')).json()) as SdkFiles);

async function integrationPack(c: Ctx, op: Operator, only?: 'typescript' | 'php' | 'openapi' | 'guide') {
  const s = await loadSdk();
  const packBrand = (await c.api.call<{ name: string }>('lobby', 'brand').catch(() => ({ name: 'Raw Casino' }))).name;
  const entries: ZipEntry[] = [];
  const keep = (name: string) =>
    !only || (only === 'typescript' && name.startsWith('slotzi-sdk-typescript/')) || (only === 'php' && name.startsWith('slotzi-sdk-php/')) || (only === 'openapi' && name === 'openapi.json') || (only === 'guide' && name === 'INTEGRATION.md');
  for (const [name, text] of Object.entries(s.files)) if (keep(name)) entries.push({ name, data: text });
  if (!only) {
    entries.unshift(
      {
        name: 'START-HERE.md',
        data: `# ${packBrand} integration pack for ${op.name}\n\nSDK version ${s.version} (${s.builtAt}).\n\n- \`INTEGRATION.md\`: the full guide (signing, wallet, webhooks, settlements, errors)\n- \`slotzi-sdk-typescript/\`: Node 18+ / Deno / Bun SDK, built and ready (\`dist/\`), with examples\n- \`slotzi-sdk-php/\`: PHP 7.4+ SDK, one file, with examples\n- \`openapi.json\`: every endpoint, for Postman, Insomnia or code generators\n- \`slotzi.env.example\`: your connection settings\n\n## Steps\n\n1. Put your signing secret in \`SLOTZI_SECRET\` (we send it separately; keep it on your server).\n2. Implement the four wallet endpoints (INTEGRATION.md §3) and tell us the URL.\n3. We run the wallet check together.\n4. Launch games with \`POST /v1/sessions\`.\n5. Subscribe to webhooks, and follow \`/v1/settlements\` for your bonus engine and dashboards.\n`,
      },
      { name: 'slotzi.env.example', data: `SLOTZI_URL=${baseUrl(c)}\nSLOTZI_OPERATOR=${op.id}\n# sent to you separately: never put it in a browser, an app or a repository\nSLOTZI_SECRET=\n` },
    );
  }
  const label = only ? { typescript: 'sdk-typescript', php: 'sdk-php', openapi: 'openapi', guide: 'guide' }[only] : 'integration';
  saveBlob(`slotzi-${label}-${op.id}-v${s.version}.zip`, zip(entries.map((e) => ({ ...e, name: `slotzi-${op.id}/${e.name}` }))));
}

// ------------------------------------------------------------------ developers page

let devOp = '';

export async function developersPage(c: Ctx, opParam?: string) {
  c.title('Developers');
  const ops = c.operators();
  devOp = opParam || devOp || ops.find((o) => o.id !== 'house')?.id || ops[0]?.id || '';
  const op = await c.call<Operator>('operator', { id: devOp });
  const [deliveries, sdk] = await Promise.all([c.call<HookDelivery[]>('hookDeliveries', { operatorId: op.id, limit: 50 }), loadSdk()]);
  const full = c.can('operators:write');
  const base = baseUrl(c);
  const hook = op.webhook;
  const evs = new Set(hook?.events ?? []);
  const methodPill = (m: string) => `<span class="mth m-${m.toLowerCase()}">${m}</span>`;
  c.page(`
    <div class="page-h"><p class="muted">Everything a casino’s developers need: credentials, SDKs for TypeScript and PHP, webhooks, and the full API with a live console. Send them the integration pack.</p>
      <select data-devop aria-label="Operator">${ops.map((o) => `<option value="${esc(o.id)}" ${o.id === op.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></div>

    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Credentials</h2><a class="muted small" href="#/operators/${esc(op.id)}">Manage keys and IPs →</a></div>
        <dl class="dl creds">
          <dt>Base URL</dt><dd><code>${esc(base)}</code> <button class="icon-btn" data-copy="${esc(base)}" title="Copy">${c.icon('copy')}</button></dd>
          <dt>Operator id</dt><dd><code>${esc(op.id)}</code> <button class="icon-btn" data-copy="${esc(op.id)}" title="Copy">${c.icon('copy')}</button></dd>
          <dt>Signing secret</dt><dd>${full ? `<code data-secret>••••••••••••••••</code> <button class="btn ghost sm" data-reveal>Reveal</button> <button class="icon-btn" data-copy-secret title="Copy">${c.icon('copy')}</button>` : `<code>${esc(op.secret)}</code>`}<div class="muted small">Send it separately from the pack, never by plain email.</div></dd>
          <dt>Wallet</dt><dd>${op.walletMode === 'seamless' ? `seamless · <code>${esc(op.walletUrl ?? 'not set')}</code>` : 'internal (we hold balances)'}</dd>
          <dt>IP allow-list</dt><dd>${op.ipAllow.length ? op.ipAllow.map((i) => `<code>${esc(i)}</code>`).join(' ') : '<span class="muted">any address</span>'}</dd>
        </dl>
      </div>
      <div class="card pack"><div class="card-h"><h2>Integration pack</h2><span class="muted small mono">SDK v${esc(sdk.version)}</span></div>
        <p class="muted small">One zip for the casino’s developers: the guide, both SDKs with examples, the OpenAPI file and their connection settings (without the secret).</p>
        <button class="btn gold" data-pack>${c.icon('download')} Download pack for ${esc(op.name)}</button>
        <div class="pack-parts">
          <button class="part" data-part="typescript"><b>TypeScript SDK</b><span>Node 18+, Deno, Bun · no dependencies</span></button>
          <button class="part" data-part="php"><b>PHP SDK</b><span>PHP 7.4+ · one file</span></button>
          <button class="part" data-part="openapi"><b>OpenAPI 3.1</b><span>Postman, Insomnia, codegen</span></button>
          <button class="part" data-part="guide"><b>Integration guide</b><span>Signing, wallet, webhooks</span></button>
        </div>
      </div>
    </section>

    <div class="card"><div class="card-h"><h2>Webhooks</h2><span class="muted small">Events pushed to ${esc(op.name)} as they happen, signed and retried until answered</span></div>
      <form class="form" data-hook>
        <label>URL<input name="url" value="${esc(hook?.url ?? '')}" placeholder="https://casino.example/hooks/slotzi" ${full ? '' : 'disabled'}></label>
        <fieldset><legend>Events</legend><div class="chk">
          <label><input type="checkbox" name="ev" value="*" ${evs.has('*') || !hook ? 'checked' : ''} ${full ? '' : 'disabled'}> <b>All events</b></label>
          ${WEBHOOK_EVENT_DOCS.map((e) => `<label title="${esc(e.when)}"><input type="checkbox" name="ev" value="${e.name}" ${evs.has(e.name) ? 'checked' : ''} ${full ? '' : 'disabled'}> <code>${e.name}</code></label>`).join('')}
        </div></fieldset>
        ${full ? `<div class="row-btns"><button class="btn gold sm">Save</button><button type="button" class="btn ghost sm" data-hooktest ${hook ? '' : 'disabled'}>Send test event</button></div>` : ''}
      </form>
      ${c.api.kind === 'browser' ? '<p class="muted small">In this demo deliveries leave from your browser, so most URLs refuse them. On the RGS server they go out from the server.</p>' : ''}
      <h3 class="sub">Recent deliveries</h3>
      ${deliveries.length ? `<table class="tbl"><thead><tr><th>When</th><th>Event</th><th>Status</th><th class="r">Attempts</th><th>Answer</th><th></th></tr></thead><tbody>
        ${deliveries.map((d) => `<tr><td class="nowrap muted">${ago(d.createdAt)}</td><td><code>${esc(d.event)}</code></td><td><span class="pill h-${esc(d.status)}">${esc(d.status)}</span></td><td class="r num">${d.attempts}</td><td class="muted small detail">${d.responseStatus ? `HTTP ${d.responseStatus}` : ''}${d.lastError ? ` ${esc(d.lastError)}` : ''}</td>
          <td class="r">${full ? `<button class="btn ghost sm" data-resend="${esc(d.id)}">Resend</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty small">No deliveries yet.</div>'}
    </div>

    <div class="card"><div class="card-h"><h2>API reference</h2><span class="muted small">Every call is signed: <code>X-Signature = HMAC_SHA256(secret, timestamp + "." + payload)</code>. Money is in micros (1,000,000 = 1.00).</span></div>
      ${API_GROUPS.map((g) => `<h3 class="sub">${g}</h3><div class="eps">${API_ENDPOINTS.filter((e) => e.group === g).map((e) => `<button class="ep" data-ep="${e.id}">${methodPill(e.method)}<code>${esc(e.path)}</code><span>${esc(e.summary)}</span><i>${c.icon('chev')}</i></button>`).join('')}</div>`).join('')}
    </div>

    <section class="cols2">
      <div class="card"><div class="card-h"><h2>Webhook events</h2></div>
        <div class="eps">${WEBHOOK_EVENT_DOCS.map((e) => `<button class="ep" data-ev="${e.name}"><code>${e.name}</code><span>${esc(e.when)}</span><i>${c.icon('chev')}</i></button>`).join('')}</div></div>
      <div class="card"><div class="card-h"><h2>Wallet endpoints the casino builds</h2></div>
        <p class="muted small">For seamless wallets: we call these on the casino’s server, signed the same way.</p>
        <div class="eps">${WALLET_CALLS.map((w) => `<button class="ep" data-wallet="${w.path}">${methodPill('POST')}<code>{walletUrl}${w.path}</code><span>${esc(w.summary.split('.')[0]!)}</span><i>${c.icon('chev')}</i></button>`).join('')}</div></div>
    </section>`);

  $('[data-devop]').addEventListener('change', (e) => {
    devOp = (e.target as HTMLSelectElement).value;
    void developersPage(c);
  });
  const host = $('[data-page]');
  host.onclick = async (ev) => {
    const t = ev.target as HTMLElement;
    const cp = t.closest<HTMLElement>('[data-copy]');
    if (cp) return void copy(cp.dataset.copy!);
    if (t.closest('[data-reveal]')) {
      const el = $('[data-secret]');
      el.textContent = el.textContent?.startsWith('•') ? op.secret : '••••••••••••••••';
      return;
    }
    if (t.closest('[data-copy-secret]')) return void copy(op.secret, 'Secret copied');
    if (t.closest('[data-pack]')) return void integrationPack(c, op).catch((e) => toast(errMsg(e), 'err'));
    const part = t.closest<HTMLElement>('[data-part]');
    if (part) return void integrationPack(c, op, part.dataset.part as never).catch((e) => toast(errMsg(e), 'err'));
    const ep = t.closest<HTMLElement>('[data-ep]');
    if (ep) return endpointModal(c, op, API_ENDPOINTS.find((e) => e.id === ep.dataset.ep)!);
    const evd = t.closest<HTMLElement>('[data-ev]');
    if (evd) {
      const d = WEBHOOK_EVENT_DOCS.find((e) => e.name === evd.dataset.ev)!;
      modal(`<span class="kicker">Webhook event</span><h2 class="mono">${d.name}</h2><p class="muted">${esc(d.when)}.</p>
        <h3>Headers</h3><pre class="code">X-Slotzi-Event: ${d.name}\nX-Slotzi-Delivery: wh_…   (unique: skip repeats)\nX-Operator-Id: ${esc(op.id)}\nX-Timestamp: 1797400001300\nX-Signature: hex(HMAC_SHA256(secret, timestamp + "." + body))</pre>
        <h3>Body</h3><pre class="code">${esc(JSON.stringify({ id: 'wh_51a0c39e7d42', event: d.name, createdAt: 1797400001300, data: d.data }, null, 2))}</pre>`, { wide: true });
      return;
    }
    const w = t.closest<HTMLElement>('[data-wallet]');
    if (w) {
      const d = WALLET_CALLS.find((x) => x.path === w.dataset.wallet)!;
      modal(`<span class="kicker">Casino wallet endpoint</span><h2 class="mono">POST {walletUrl}${d.path}</h2><p class="muted">${esc(d.summary)}.</p>
        <h3>We send</h3><pre class="code">${esc(JSON.stringify(d.body, null, 2))}</pre><h3>They answer</h3><pre class="code">${esc(JSON.stringify(d.response, null, 2))}</pre>
        <p class="muted small">Or <code>{ "error": "INSUFFICIENT_FUNDS" }</code>. The SDKs verify our signature: <code>verifyWalletRequest(secret, headers, rawBody)</code>.</p>`, { wide: true });
      return;
    }
    if (t.closest('[data-hooktest]')) {
      try {
        const r = await c.call<{ delivery: HookDelivery }>('testWebhook', { operatorId: op.id });
        toast(r.delivery?.status === 'delivered' ? `Delivered: HTTP ${r.delivery.responseStatus}` : `Not delivered: ${r.delivery?.lastError ?? 'no answer'}`, r.delivery?.status === 'delivered' ? 'ok' : 'err');
      } catch (er) {
        toast(errMsg(er), 'err');
      }
      return void developersPage(c);
    }
    const rs = t.closest<HTMLElement>('[data-resend]');
    if (rs) {
      await c.call('resendHook', { id: rs.dataset.resend }).then(() => toast('Queued again', 'ok'), (er) => toast(errMsg(er), 'err'));
      return void developersPage(c);
    }
  };
  $('[data-hook]').addEventListener('change', (e) => {
    const cb = e.target as HTMLInputElement;
    if (cb.name !== 'ev') return;
    const boxes = $$<HTMLInputElement>('[data-hook] input[name=ev]');
    if (cb.value === '*' && cb.checked) boxes.forEach((b) => b.value !== '*' && (b.checked = false));
    else if (cb.checked) boxes.find((b) => b.value === '*')!.checked = false;
  });
  $('[data-hook]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    try {
      await c.call('setWebhook', { operatorId: op.id, url: String(f.get('url') ?? ''), events: f.getAll('ev').map(String) });
      toast('Webhook saved', 'ok');
      void developersPage(c);
    } catch (er) {
      toast(errMsg(er), 'err');
    }
  });
}

function endpointModal(c: Ctx, op: Operator, e: ApiEndpoint) {
  const full = c.can('operators:write');
  const samples = { curl: curlSample(e, op.id, baseUrl(c)), typescript: tsSample(e), php: phpSample(e) };
  const { panel } = modal(
    `<span class="kicker">${esc(e.group)}</span><h2 class="ep-title"><span class="mth m-${e.method.toLowerCase()}">${e.method}</span> <code>${esc(e.path)}</code></h2>
    <p class="muted">${esc(e.desc)}</p>
    ${e.params.length ? `<table class="tbl params"><thead><tr><th>Name</th><th>In</th><th>Type</th><th>Description</th></tr></thead><tbody>${e.params.map((p) => `<tr><td><code>${esc(p.name)}</code>${p.required ? ' <span class="req">required</span>' : ''}</td><td class="muted">${p.in}</td><td class="mono small">${esc(p.type)}</td><td class="small">${esc(p.desc)}</td></tr>`).join('')}</tbody></table>` : ''}
    <div class="tabs" data-tabs>${Object.keys(samples).map((k, i) => `<button class="${i === 1 ? 'on' : ''}" data-tab="${k}">${k === 'typescript' ? 'TypeScript' : k === 'php' ? 'PHP' : 'curl'}</button>`).join('')}<button class="icon-btn" data-copysample title="Copy">${c.icon('copy')}</button></div>
    <pre class="code" data-sample>${esc(samples.typescript)}</pre>
    <h3>Response</h3><pre class="code">${esc(JSON.stringify(e.response, null, 2))}</pre>
    ${full ? `<h3>Try it as ${esc(op.name)}</h3>
      <div class="try"><span class="mth m-${e.method.toLowerCase()}">${e.method}</span><input data-trypath value="${esc(exampleTarget(e))}"></div>
      ${e.body ? `<textarea data-trybody rows="${Math.min(12, JSON.stringify(e.body, null, 2).split('\n').length + 1)}">${esc(JSON.stringify(e.body, null, 2))}</textarea>` : ''}
      <div class="row-btns"><button class="btn gold sm" data-try>Send</button><span class="muted small">${e.method === 'GET' ? 'Reads live data.' : 'Runs for real against this operator, and is written to the audit trail.'}</span></div>
      <pre class="code" data-tryout hidden></pre>` : ''}`,
    { wide: true },
  );
  let tab: keyof typeof samples = 'typescript';
  panel.querySelector('[data-tabs]')!.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-tab]');
    if (b) {
      tab = b.dataset.tab as keyof typeof samples;
      panel.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b));
      panel.querySelector('[data-sample]')!.textContent = samples[tab];
    }
    if ((ev.target as HTMLElement).closest('[data-copysample]')) void copy(samples[tab]);
  });
  panel.querySelector('[data-try]')?.addEventListener('click', async () => {
    const out = panel.querySelector<HTMLElement>('[data-tryout]')!;
    out.hidden = false;
    out.textContent = 'Sending…';
    let body: unknown = {};
    const ta = panel.querySelector<HTMLTextAreaElement>('[data-trybody]');
    if (ta) {
      try {
        body = JSON.parse(ta.value || '{}');
      } catch {
        out.textContent = 'The body is not valid JSON.';
        return;
      }
    }
    const t0 = performance.now();
    try {
      const r = await c.call('apiTry', { operatorId: op.id, method: e.method, path: panel.querySelector<HTMLInputElement>('[data-trypath]')!.value.trim(), body });
      out.classList.remove('bad');
      out.textContent = `200 OK · ${Math.round(performance.now() - t0)} ms\n\n${JSON.stringify(r, null, 2)}`;
    } catch (er) {
      out.classList.add('bad');
      out.textContent = `Error: ${(er as { code?: string }).code ?? ''} ${errMsg(er)}`;
    }
  });
}

// ------------------------------------------------------------------ media page

interface MediaFile { path: string; label: string; kind: string; w: number; h: number; bytes: number }
interface MediaIndex { builtAt: string; brand: MediaFile[]; games: Record<string, MediaFile[]> }
let mediaIdx: MediaIndex | undefined;
const idx0 = (p: string) => mediaIdx?.brand.find((f) => f.path === p);
const href = (p: string) => (/^(data:|https?:)/.test(p) ? p : `../${p}`);

let studioName = 'Raw Studio';
function factSheet(g: GameEntry) {
  const rtps = Object.entries(g.rtpVariants).map(([k, v]) => `${pct(v)} (variant ${k})`).join(', ');
  return `# ${g.name}\n\nBy ${studioName}. ${g.description}\n\n| | |\n|---|---|\n| Type | ${g.mechanic} |\n| Grid | ${g.grid} |\n| RTP | ${rtps}${g.rtpRange ? ` · ${pct(g.rtpRange[0])} to ${pct(g.rtpRange[1])} by choice` : ''} |\n| Volatility | ${g.volatility} |\n| Max win | ${mult(g.maxWinX)} |\n${g.hitRate ? `| Hit rate | 1 in ${(1 / g.hitRate).toFixed(1)} |\n` : ''}${g.bonusBuyCost ? `| Bonus buy | ${g.bonusBuyCost}× bet |\n` : ''}| Released | ${g.releasedAt} |\n| Devices | Desktop, tablet and phone (portrait and landscape) |\n\nFull maths (PAR sheet) on request.\n`;
}

async function fetchBytes(path: string) {
  const r = await fetch(href(path));
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}

async function mediaPack(gs: GameEntry[], idx: MediaIndex, withBrand: boolean, name: string, btn?: HTMLElement) {
  const files: ZipEntry[] = [];
  const all = [...(withBrand ? idx.brand.map((f) => ({ dir: 'brand', f })) : []), ...gs.flatMap((g) => (idx.games[g.id] ?? []).map((f) => ({ dir: g.id, f })))];
  let done = 0;
  const label = btn?.textContent ?? '';
  for (const { dir, f } of all) {
    const file = f.path.startsWith('data:') ? `${f.kind}.${f.path.slice(11, f.path.indexOf(';')).replace('svg+xml', 'svg').replace('jpeg', 'jpg')}` : f.path.split('/').pop();
    files.push({ name: `${dir}/${file}`, data: await fetchBytes(f.path) });
    if (btn) btn.textContent = `Packing ${++done} of ${all.length}…`;
  }
  for (const g of gs) {
    files.push({ name: `${g.id}/fact-sheet.md`, data: factSheet(g) });
    files.push({ name: `${g.id}/description.txt`, data: `${g.name}\n\n${g.description}\n` });
  }
  if (btn) btn.textContent = label;
  saveBlob(name, zip(files));
}

export async function mediaPage(c: Ctx) {
  c.title('Media');
  mediaIdx ??= (await (await fetch('../media/index.json')).json()) as MediaIndex;
  // the brand kit is whatever brand is in force (white-label), not a fixed file
  const brand = await c.api.call<{ name: string; logo: string; mark?: string }>('lobby', 'brand');
  const dims = async (s: string) => {
    const i = new Image();
    i.src = s;
    await i.decode().catch(() => undefined);
    return [i.naturalWidth, i.naturalHeight];
  };
  const brandFiles: MediaFile[] = [];
  for (const [label, kind, p] of [['Logo', 'logo', brand.logo], ['Mark', 'logo-small', brand.mark]] as const) {
    if (!p || brandFiles.some((f) => f.path === p)) continue;
    const s = /^(data:|https?:)/.test(p) ? p : `../${p}`;
    const [w, h] = await dims(s);
    brandFiles.push({ path: p, label: `${brand.name} ${label.toLowerCase()}`, kind, w: w!, h: h!, bytes: p.startsWith('data:') ? Math.round((p.length * 3) / 4) : (idx0(p)?.bytes ?? (await (await fetch(s)).blob()).size) });
  }
  const idx = { ...mediaIdx, brand: brandFiles };
  studioName = brand.name;
  const live = c.games().filter((g) => g.status === 'live' && idx.games[g.id]?.length);
  const total = live.reduce((s, g) => s + idx.games[g.id]!.reduce((a, f) => a + f.bytes, 0), 0) + idx.brand.reduce((a, f) => a + f.bytes, 0);
  // lead with the painted marketing art; screenshots where a game has none
  const preview = (g: GameEntry) => ['hero', 'promo', 'screenshot-desktop'].map((k) => idx.games[g.id]!.find((f) => f.kind === k)).find(Boolean) ?? idx.games[g.id]![0]!;
  const ORIGINALS = ['crash', 'plinko', 'wheel', 'dice', 'coinflip', 'roulette', 'craps', 'chicken', 'blackjack', 'scratch'];
  live.sort((a, b) => Number(ORIGINALS.includes(a.mechanic)) - Number(ORIGINALS.includes(b.mechanic)) || b.releasedAt.localeCompare(a.releasedAt));
  c.page(`
    <div class="page-h"><p class="muted">Marketing packs for casinos: logos, lobby art, banners, desktop and phone screenshots, and a fact sheet for every game.</p>
      <button class="btn gold" data-all>${c.icon('download')} Download everything (${kb(total)})</button></div>
    <div class="card brand-kit"><div class="card-h"><h2>${esc(brand.name)} brand kit</h2><button class="btn ghost sm" data-brand>Download</button></div>
      <div class="media-files">${idx.brand.map((f) => `<a class="mf" href="${esc(href(f.path))}" download="${esc(f.kind)}.png"><img src="${esc(href(f.path))}" alt=""><span><b>${esc(f.label)}</b>${f.w}×${f.h} · ${kb(f.bytes)}</span></a>`).join('')}</div></div>
    <div class="media-grid">${live
      .map((g) => {
        const files = idx.games[g.id]!;
        const p = preview(g);
        return `<div class="card media-card">
          <div class="mc-art"><img src="../${esc(p.path)}" alt="${esc(g.name)} screenshot" loading="lazy"></div>
          <div class="mc-h"><div><h2>${esc(g.name)}</h2><p class="muted small">${pct(Object.values(g.rtpVariants)[0] ?? 0)} RTP · ${mult(g.maxWinX)} max · ${esc(g.volatility)}</p></div>
            <button class="btn gold sm" data-pack="${esc(g.id)}">${c.icon('download')} Pack</button></div>
          <div class="mc-files">${files.map((f) => `<a href="../${esc(f.path)}" download title="${f.w}×${f.h} · ${kb(f.bytes)}">${esc(f.label)}<span>${f.w}×${f.h}</span></a>`).join('')}<a href="#" data-sheet="${esc(g.id)}">Fact sheet<span>.md</span></a></div>
        </div>`;
      })
      .join('')}</div>
    <p class="muted small">Assets updated ${esc(idx.builtAt)}. Screenshots are taken from the live games at 1920×1080 (desktop) and 1179×2556 (iPhone).</p>`);
  $('[data-page]').onclick = async (ev) => {
    const t = ev.target as HTMLElement;
    const b = t.closest<HTMLElement>('[data-pack],[data-all],[data-brand]');
    const sheet = t.closest<HTMLElement>('[data-sheet]');
    if (sheet) {
      ev.preventDefault();
      const g = live.find((x) => x.id === sheet.dataset.sheet)!;
      saveBlob(`${g.id}-fact-sheet.md`, new Blob([factSheet(g)], { type: 'text/markdown' }));
      return;
    }
    if (!b || b.hasAttribute('disabled')) return;
    b.setAttribute('disabled', '');
    try {
      if (b.dataset.pack) {
        const g = live.find((x) => x.id === b.dataset.pack)!;
        await mediaPack([g], idx, false, `${slug(brand.name)}-${g.id}-media.zip`, b);
      } else if (b.hasAttribute('data-brand')) await mediaPack([], idx, true, `${slug(brand.name)}-brand-kit.zip`, b);
      else await mediaPack(live, idx, true, `${slug(brand.name)}-media-${new Date().toISOString().slice(0, 10)}.zip`, b);
      toast('Pack downloaded', 'ok');
    } catch (er) {
      toast(errMsg(er), 'err');
    } finally {
      b.removeAttribute('disabled');
    }
  };
}

