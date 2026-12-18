/**
 * Server error monitoring (Sentry). Off unless SENTRY_DSN is set in Render's environment settings.
 * Reports unexpected errors (500s, background job failures, crashes), never expected ones like a
 * wrong password or insufficient funds. No request bodies, cookies, headers or IP addresses are sent.
 */
import * as Sentry from '@sentry/node';

const DSN = process.env.SENTRY_DSN;
export const monitoring = !!DSN;

if (DSN) {
  Sentry.init({
    dsn: DSN,
    environment: process.env.SITE_STAGE ?? process.env.NODE_ENV ?? 'development',
    release: process.env.RENDER_GIT_COMMIT,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    beforeSend(e) {
      if (e.request) e.request = { method: e.request.method, url: e.request.url?.split('?')[0] };
      if (e.user) e.user = { id: e.user.id };
      return e;
    },
  });
}

export function report(e: unknown, context?: Record<string, unknown>) {
  if (!DSN) return;
  Sentry.withScope((s) => {
    if (context) s.setContext('details', context);
    Sentry.captureException(e);
  });
}

/** a background job's run that came back not ok */
export function reportJob(name: string, result: unknown) {
  if (!DSN) return;
  Sentry.withScope((s) => {
    s.setTag('job', name);
    s.setContext('result', { result: JSON.stringify(result).slice(0, 2000) });
    Sentry.captureMessage(`background job ${name} failed`, 'error');
  });
}
