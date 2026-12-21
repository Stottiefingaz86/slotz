/**
 * Content Security Policy for every built page (run after the build): a <meta> policy in each HTML file that lets
 * scripts run only from our own files plus that page's own inline scripts (by their SHA-256), so an injected
 * <script> or a script from another site never runs. Usage: npx tsx tools/platform/csp.ts [distDir]
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2] ?? 'apps/web/dist';
/** Cloudflare Turnstile (the robot check on sign-in), when it's switched on */
const TURNSTILE = 'https://challenges.cloudflare.com';

function htmlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === 'assets' || n === 'art' || n === 'media' ? [] : htmlFiles(p);
    return n.endsWith('.html') ? [p] : [];
  });
}

let n = 0;
for (const file of htmlFiles(dist)) {
  let html = readFileSync(file, 'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\s*/g, '');
  const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]!, 'utf8').digest('base64')}'`);
  const policy = [
    "default-src 'self'",
    `script-src 'self' ${hashes.join(' ')} ${TURNSTILE}`.replace(/\s+/g, ' ').trim(),
    // styles: our own files, plus the inline styles the pages set as they render
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://cdn.opticodds.com",
    "font-src 'self' data:",
    "media-src 'self' data: blob:",
    `connect-src 'self' ${TURNSTILE} https://*.ingest.sentry.io https://*.ingest.de.sentry.io https://*.ingest.us.sentry.io`,
    `frame-src 'self' ${TURNSTILE}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  html = html.replace(/<head([^>]*)>/i, `<head$1>\n    <meta http-equiv="Content-Security-Policy" content="${policy}">`);
  writeFileSync(file, html);
  n++;
}
console.log(`content security policy written into ${n} pages`);
