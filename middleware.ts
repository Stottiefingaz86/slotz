/**
 * Vercel routing middleware for the API: the site sends /api to the game server (Render) through Vercel, so the server
 * only ever sees Vercel's machine, not the player. This passes on where the player really is (Vercel's look-up of
 * their address): country, region and city, for country blocking, sign-in alerts and reports. Anything a browser
 * sends under these names is replaced.
 */
import { geolocation, next } from '@vercel/functions';

export const config = { matcher: '/api/:path*' };

export default function middleware(request: Request) {
  const geo = geolocation(request);
  const headers = new Headers(request.headers);
  for (const k of ['x-raw-country', 'x-raw-region', 'x-raw-city']) headers.delete(k);
  if (geo.country) headers.set('x-raw-country', geo.country);
  if (geo.countryRegion) headers.set('x-raw-region', geo.countryRegion);
  if (geo.city) headers.set('x-raw-city', encodeURIComponent(geo.city));
  return next({ request: { headers } });
}
