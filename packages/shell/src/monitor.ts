/**
 * Error monitoring (Sentry) for the lobby, the back office and every game.
 *
 * Off unless the build has a DSN: on Vercel, set VITE_SENTRY_DSN in the project's environment
 * variables (never in the repo). The SDK then loads on its own, after the page, so it costs nothing
 * up front. Privacy: no IP addresses, no cookies, no form fields, no screen recording; a player is only
 * ever the session's anonymous id, never a name or email.
 */
const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
const DSN = env.VITE_SENTRY_DSN;
let started = false;

export function startMonitoring(app: string) {
  if (!DSN || started || typeof window === 'undefined') return;
  started = true;
  const go = () =>
    void import('@sentry/browser').then((S) => {
      S.init({
        dsn: DSN,
        environment: env.VITE_SENTRY_ENV ?? (location.hostname === 'localhost' ? 'local' : 'production'),
        release: env.VITE_RELEASE,
        sendDefaultPii: false,
        tracesSampleRate: 0,
        // noise we can't act on: browser extensions, network drops, the player leaving mid-request
        ignoreErrors: ['ResizeObserver loop', 'Non-Error promise rejection', 'AbortError', 'Load failed', 'Failed to fetch', 'NetworkError'],
        denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari-(web-)?extension:\/\//],
        beforeSend(e) {
          if (e.request) delete e.request.cookies;
          if (e.user) e.user = { id: e.user.id };
          return e;
        },
      });
      S.setTag('app', app);
    });
  if (document.readyState === 'complete') go();
  else addEventListener('load', go, { once: true });
}
