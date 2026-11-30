import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { HttpError, ok, readJson } from '@/server/http';
import * as drive from '@/server/services/drive.service';
import { str } from '@/server/validate';

const STATE_COOKIE = 'drive_oauth_state';
const SETTINGS_PAGE = '/dashboard/settings';

// Admin: connection status. ?check=1 also asks Google (account, free space).
export async function status({ req, query }) {
  return ok(await drive.status({ check: Boolean(query.get('check')), origin: drive.siteOrigin(req) }));
}

// Admin: { clientId, clientSecret? }
export async function saveCredentials({ req }) {
  return ok(await drive.saveCredentials(await readJson(req), { origin: drive.siteOrigin(req) }), 'Saved. Now click “Connect Google Drive”.');
}

export async function disconnect({ req }) {
  return ok(await drive.disconnect({ origin: drive.siteOrigin(req) }), 'Google Drive disconnected. Files already in Drive stay there and keep showing on the site.');
}

// Admin: GET → Google's consent page. A random state in a short-lived cookie protects the callback.
export async function connect({ req }) {
  const state = crypto.randomBytes(24).toString('hex');
  const origin = drive.siteOrigin(req);
  const res = NextResponse.redirect(await drive.authUrl(state, origin));
  res.cookies.set(STATE_COOKIE, state, { httpOnly: true, sameSite: 'lax', secure: origin.startsWith('https:'), path: '/api/drive', maxAge: 600 });
  return res;
}

// Admin: Google sends the browser back here with ?code&state
export async function callback({ req, query }) {
  const origin = drive.siteOrigin(req);
  const back = (params) => {
    const url = new URL(SETTINGS_PAGE, origin);
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
    url.hash = 'google-drive';
    const res = NextResponse.redirect(url);
    res.cookies.delete({ name: STATE_COOKIE, path: '/api/drive' });
    return res;
  };
  const expected = req.cookies.get(STATE_COOKIE)?.value;
  if (query.get('error')) return back({ drive: 'error', message: query.get('error') === 'access_denied' ? 'You cancelled the Google sign-in.' : str(query.get('error'), 100) });
  if (!expected || expected !== query.get('state')) return back({ drive: 'error', message: 'The sign-in link expired. Please click “Connect Google Drive” again.' });
  try {
    await drive.finishAuth(str(query.get('code'), 1000), origin);
    return back({ drive: 'connected' });
  } catch (error) {
    return back({ drive: 'error', message: error instanceof HttpError ? error.message : 'Could not connect Google Drive.' });
  }
}

// Admin: { url, kind? } → registers a shared Drive file → { id, src, kind, width, height, … }
export async function addLink({ req, session }) {
  const { url, kind } = await readJson(req);
  return ok(await drive.addLink(url, { kind: ['image', 'video'].includes(kind) ? kind : undefined, userId: session._id }), 'Added from Google Drive.');
}

// Public: GET /api/drive/file/<id> — registered Drive files only
export async function file(req, id) {
  const found = await drive.openFile(id, { range: req.headers.get('range') || undefined }).catch((error) => {
    console.error('Drive file failed:', error.message);
    return null;
  });
  if (!found) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(found.body, { status: found.status, headers: { ...found.headers, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" } });
}
