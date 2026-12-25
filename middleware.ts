/**
 * Vercel routing middleware.
 *
 * 1. The PIN gate. While SITE_PIN is set in Vercel's environment settings, every page, game and API call needs the PIN
 *    first. A visitor without it gets the PIN page; the right PIN sets a cookie (30 days, this browser only) and sends
 *    them on to the page they asked for. Remove SITE_PIN to open the site. The PIN is never in the code: only Vercel
 *    holds it, and the cookie holds a keyed hash of it, so changing the PIN signs everyone out.
 *    Pictures, sounds, fonts and scripts aren't checked (they're useless without the pages, and checking them would
 *    run this on every file); pages, the API and affiliate links are.
 *
 * 2. Player location for the API: the site sends /api to the game server (Render) through Vercel, so the server only
 *    ever sees Vercel's machine, not the player. This passes on where the player really is (Vercel's look-up of their
 *    address): country, region and city, for country blocking, sign-in alerts and reports. Anything a browser sends
 *    under these names is replaced.
 */
import { geolocation, next } from '@vercel/functions';

export const config = {
  // everything except static files (a path ending in a file extension other than .html)
  matcher: ['/', '/((?!.*\\.(?:js|mjs|css|map|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp3|ogg|wav|m4a|mp4|webm|glb|gltf|ktx2|bin|json|webmanifest|txt|xml)$).*)'],
};

const COOKIE = 'raw_pin';
const PIN_PATH = '/__pin';
const DAYS = 30;

export default async function middleware(request: Request) {
  const url = new URL(request.url);
  const pin = (process.env.SITE_PIN ?? '').trim();

  if (pin) {
    const want = await token(pin);
    if (url.pathname === PIN_PATH && request.method === 'POST') return unlock(request, pin, want);
    if (cookie(request, COOKIE) !== want) {
      if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/go/'))
        return new Response(JSON.stringify({ error: { code: 'PIN_REQUIRED', message: 'Enter the site PIN first' } }), {
          status: 401,
          headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
        });
      return page(url.pathname + url.search, false);
    }
  }

  if (url.pathname.startsWith('/api/')) {
    const geo = geolocation(request);
    const headers = new Headers(request.headers);
    for (const k of ['x-raw-country', 'x-raw-region', 'x-raw-city']) headers.delete(k);
    if (geo.country) headers.set('x-raw-country', geo.country);
    if (geo.countryRegion) headers.set('x-raw-region', geo.countryRegion);
    if (geo.city) headers.set('x-raw-city', encodeURIComponent(geo.city));
    return next({ request: { headers } });
  }
  return next();
}

/** the cookie's value: a keyed hash of the PIN, so the cookie can't be made without knowing it */
async function token(pin: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('raw-casino-site-pin:' + pin), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('unlocked'));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function cookie(request: Request, name: string) {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return '';
}

/** only send people back to a page on this site */
function safeNext(v: unknown) {
  const s = typeof v === 'string' ? v : '';
  return s.startsWith('/') && !s.startsWith('//') && !s.startsWith('/\\') && !s.startsWith(PIN_PATH) ? s : '/';
}

async function unlock(request: Request, pin: string, want: string) {
  const form = await request.formData().catch(() => null);
  const given = String(form?.get('pin') ?? '').trim();
  const to = safeNext(form?.get('next'));
  if (given.length > 0 && given.length <= 32 && (await token(given)) === want && given === pin) {
    return new Response(null, {
      status: 303,
      headers: {
        location: to,
        'set-cookie': `${COOKIE}=${want}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`,
        'cache-control': 'no-store',
      },
    });
  }
  await new Promise((r) => setTimeout(r, 900)); // slows guessing
  return page(to, true);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** the PIN page: the site's Log out pop-up style (grey panel, icon well, title, line, field, light button) */
function page(nextPath: string, wrong: boolean) {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#13171b"><title>Raw Casino</title>
<style>
@font-face{font-family:Montserrat;src:url(/fonts/montserrat.woff2) format('woff2');font-weight:100 900;font-display:swap}
*{box-sizing:border-box}html,body{height:100%;margin:0}
body{display:grid;place-items:center;padding:24px;background:#13171b;color:#f0f2f4;font-family:Montserrat,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.p{width:100%;max-width:400px;padding:30px 26px 26px;border-radius:18px;background:#1a1f24;box-shadow:inset 0 0 0 1px rgba(240,242,244,.06);text-align:center}
.logo{display:block;height:44px;width:auto;margin:0 auto 22px}
.ic{display:grid;place-items:center;width:56px;height:56px;margin:0 auto 16px;border-radius:50%;background:#2c343c;color:#e8ecf0}
h1{margin:0 0 8px;font-size:22px;font-weight:800;letter-spacing:-.01em}
p{margin:0 0 22px;font-size:14px;line-height:1.55;color:#9fafbf}
input{width:100%;height:56px;border:0;border-radius:12px;background:#12161a;color:#f0f2f4;font:800 26px/1 Montserrat,system-ui,sans-serif;letter-spacing:.5em;text-indent:.5em;text-align:center;outline:none;box-shadow:inset 0 0 0 1px rgba(240,242,244,.08)}
input:focus{box-shadow:inset 0 0 0 1px rgba(232,236,240,.35)}
input[aria-invalid=true]{box-shadow:inset 0 0 0 1px rgba(239,93,94,.6)}
.err{margin:10px 0 0;font-size:13px;font-weight:600;color:#ef5d5e}
button{width:100%;height:48px;margin-top:16px;border:0;border-radius:12px;background:#e8ecf0;color:#12161a;font:800 15px Montserrat,system-ui,sans-serif;cursor:pointer}
button:hover{background:#fff}
.f{margin-top:18px;font-size:12px;color:#7a8794}
</style></head><body>
<form class="p" method="post" action="${PIN_PATH}" autocomplete="off">
<img class="logo" src="/brand/raw-casino-logo.png" alt="Raw Casino">
<span class="ic" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg></span>
<h1>Private beta</h1>
<p>Enter the PIN to open Raw Casino.</p>
<input name="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="12" autofocus required aria-label="PIN"${wrong ? ' aria-invalid="true"' : ''}>
${wrong ? '<div class="err" role="alert">That PIN isn’t right. Try again.</div>' : ''}
<input type="hidden" name="next" value="${esc(nextPath)}">
<button type="submit">Enter</button>
<div class="f">18+ only. Play money while in beta.</div>
</form></body></html>`;
  return new Response(html, {
    status: wrong ? 401 : 200,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
  });
}
