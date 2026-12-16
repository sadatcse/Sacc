// Google Drive storage (Dashboard → Settings → Google Drive).
//
// The admin creates an OAuth client in Google Cloud, pastes its Client ID + secret in Settings and clicks
// "Connect Google Drive". The site then keeps a refresh token (encrypted, see src/lib/secret-box.js) and uploads
// photos / videos into a folder it creates in that Drive ("<club> Website" → Gallery, News).
// Scope: drive.file — the site can only see files it created itself, never the rest of the Drive.
//
// Files are shown through /api/drive/file/<fileId> (openFile below):
//   photos → fetched once, re-encoded (WebP, ≤ 2000 px) and cached in UPLOAD_DIR/.drive-cache
//   videos → streamed with seeking (Range); public pages use Google's player instead (drivePreviewUrl)
// Files added from a share link ("Anyone with the link") are read without signing in, so they work even when
// Drive isn't connected.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import connectDB from '@/lib/db';
import Setting from '@/models/Setting';
import DriveFile from '@/models/DriveFile';
import { encryptSecret, decryptSecret } from '@/lib/secret-box';
import { encodeImage, sniffImage } from '@/lib/image-encode';
import { DRIVE_CACHE_DIR } from '@/lib/upload-dir';
import { driveSrc, isDriveFolderLink, parseDriveLink } from '@/lib/drive-link';
import { siteConfig } from '@/config/site';
import { HttpError } from '@/server/http';
import { str } from '@/server/validate';

const SETTING_KEY = 'googleDrive';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const FILE_FIELDS = 'id,name,mimeType,size,imageMediaMetadata(width,height),videoMediaMetadata(width,height,durationMillis)';
export const ROOT_FOLDER_NAME = `${siteConfig.shortName} Website`;
const SUB_FOLDERS = { gallery: 'Gallery', news: 'News', general: 'Other' };
const MAX_LINK_IMAGE_BYTES = 30 * 1024 * 1024;
const CACHE_EDGE = 2000;

// The site's own address, taken from the request — the same code runs on several domains, so the redirect URI is
// never typed in anywhere. Falls back to NEXT_PUBLIC_SITE_URL.
export function siteOrigin(req) {
  const fallback = siteConfig.url.replace(/\/$/, '');
  if (!req?.headers) return fallback;
  const first = (name) => String(req.headers.get(name) || '').split(',')[0].trim();
  const host = first('x-forwarded-host') || first('host');
  if (!/^[a-z0-9.-]+(:\d{1,5})?$/i.test(host)) return fallback;
  let proto = first('x-forwarded-proto').toLowerCase();
  if (proto !== 'http' && proto !== 'https') proto = new URL(req.url).protocol.replace(':', '');
  // Behind cPanel's proxy the app itself often sees http. Google only accepts https redirect URIs (except localhost),
  // so any real domain is https.
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)) proto = 'https';
  return `${proto}://${host.toLowerCase()}`;
}

export const redirectUri = (origin = siteOrigin()) => `${origin}/api/drive/callback`;

// ---------- stored configuration ----------

// Kept on globalThis so pages and API routes (bundled separately) share it
const memo = (globalThis.__usaccDrive ??= { config: null, configAt: 0, token: '', tokenFor: '', tokenExpires: 0, files: new Map() });
const CONFIG_MS = 60 * 1000;

async function config({ fresh = false } = {}) {
  if (!fresh && memo.config && Date.now() - memo.configAt < CONFIG_MS) return memo.config;
  await connectDB();
  const v = (await Setting.findOne({ key: SETTING_KEY }).lean())?.value || {};
  memo.config = {
    clientId: v.clientId || process.env.GOOGLE_DRIVE_CLIENT_ID || '',
    clientSecret: decryptSecret(v.clientSecretEnc) || process.env.GOOGLE_DRIVE_CLIENT_SECRET || '',
    refreshToken: decryptSecret(v.refreshTokenEnc) || process.env.GOOGLE_DRIVE_REFRESH_TOKEN || '',
    account: v.account || null,
    folders: v.folders || {},
    connectedAt: v.connectedAt || null,
  };
  memo.configAt = Date.now();
  return memo.config;
}

async function saveConfig(patch) {
  await connectDB();
  const $set = Object.fromEntries(Object.entries(patch).map(([k, v]) => [`value.${k}`, v]));
  await Setting.updateOne({ key: SETTING_KEY }, { $set }, { upsert: true });
  memo.config = null;
}

const NOT_CONNECTED = 'Google Drive is not connected yet. Connect it in Dashboard → Settings → Google Drive.';

// ---------- Google API calls ----------

async function accessToken() {
  const cfg = await config();
  if (!cfg.clientId || !cfg.clientSecret || !cfg.refreshToken) throw new HttpError(400, NOT_CONNECTED);
  if (memo.token && memo.tokenFor === cfg.refreshToken && memo.tokenExpires > Date.now() + 60_000) return memo.token;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: cfg.clientId, client_secret: cfg.clientSecret, refresh_token: cfg.refreshToken, grant_type: 'refresh_token' }),
    signal: AbortSignal.timeout(20_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    if (data.error === 'invalid_grant') throw new HttpError(400, 'Google Drive access has expired or was removed — connect it again in Dashboard → Settings → Google Drive.');
    throw new HttpError(502, `Google sign-in failed: ${data.error_description || data.error || res.status}`);
  }
  Object.assign(memo, { token: data.access_token, tokenFor: cfg.refreshToken, tokenExpires: Date.now() + (Number(data.expires_in) || 3600) * 1000 });
  return memo.token;
}

// Authorized request → parsed JSON (throws HttpError with Google's message)
async function gjson(url, { method = 'GET', headers = {}, body, timeout = 60_000 } = {}) {
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${await accessToken()}`, ...(body && typeof body === 'string' && { 'Content-Type': 'application/json; charset=UTF-8' }), ...headers },
    body,
    signal: AbortSignal.timeout(timeout),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(res.status === 404 ? 404 : 502, `Google Drive: ${data.error?.message || res.statusText || res.status}`);
  return data;
}

async function createFolder(name, parent) {
  const folder = await gjson(`${API}/files?fields=id`, { method: 'POST', body: JSON.stringify({ name, mimeType: FOLDER_MIME, ...(parent && { parents: [parent] }) }) });
  return folder.id;
}

// Drive folder id for "gallery" / "news" / "general" (created on first use, inside "<club> Website")
async function folderFor(kind) {
  const cfg = await config();
  const folders = { ...cfg.folders };
  if (!folders.root) folders.root = await createFolder(ROOT_FOLDER_NAME);
  const key = SUB_FOLDERS[kind] ? kind : 'general';
  if (!folders[key]) folders[key] = await createFolder(SUB_FOLDERS[key], folders.root);
  if (folders.root !== cfg.folders.root || folders[key] !== cfg.folders[key]) await saveConfig({ folders });
  return folders[key];
}

// The admin may have deleted the site's folder in Drive → make new folders and try once more
async function withFolder(kind, run) {
  try {
    return await run(await folderFor(kind));
  } catch (error) {
    if (error.status !== 404) throw error;
    await saveConfig({ folders: {} });
    return run(await folderFor(kind));
  }
}

// "Anyone with the link can view" — needed for Google's video player on public pages. Some school / work accounts
// forbid it; then the file is still shown through this site.
async function makePublic(fileId) {
  try {
    await gjson(`${API}/files/${fileId}/permissions?fields=id`, { method: 'POST', body: JSON.stringify({ role: 'reader', type: 'anyone' }) });
    return true;
  } catch {
    return false;
  }
}

const safeName = (name, fallback) => str(name, 120).replace(/[\\/:*?"<>|]+/g, '-') || fallback;

function info(doc) {
  return {
    id: doc.fileId,
    src: driveSrc(doc.fileId),
    kind: doc.kind,
    name: doc.name || '',
    mimeType: doc.mimeType || '',
    size: doc.size || 0,
    width: doc.width,
    height: doc.height,
    public: doc.public !== false,
    owned: Boolean(doc.owned),
  };
}

async function register(fileId, data) {
  const doc = await DriveFile.findOneAndUpdate({ fileId }, { $set: { fileId, ...data } }, { upsert: true, returnDocument: 'after' }).lean();
  memo.files.set(fileId, { doc, at: Date.now() });
  return info(doc);
}

// ---------- uploads by the site ----------

// A PDF (Dashboard → Constitution) → { id, url } — shared as "anyone with the link", opened in Google's viewer
export async function uploadPdf({ data, name, userId }) {
  if (!(await isConnected())) throw new HttpError(400, 'Google Drive is not connected yet — connect it in Dashboard → Settings → Google Drive, or paste a link instead.');
  const file = await uploadBuffer({ data, name, mimeType: 'application/pdf', folder: 'general', kind: 'document', userId });
  return { id: file.id, url: `https://drive.google.com/file/d/${file.id}/view` };
}

// Small file in one request (photos, thumbnails). For photos the encoded bytes are cached right away.
export async function uploadBuffer({ data, name, mimeType, folder = 'general', kind = 'image', width, height, userId }) {
  const file = await withFolder(folder, async (parent) => {
    const boundary = `usacc${crypto.randomBytes(8).toString('hex')}`;
    const meta = JSON.stringify({ name: safeName(name, `${kind}-${Date.now()}`), parents: [parent] });
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`),
      data,
      Buffer.from(`\r\n--${boundary}--`),
    ]);
    return gjson(`${UPLOAD_API}/files?uploadType=multipart&fields=${FILE_FIELDS}`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body, timeout: 120_000 });
  });
  const shared = await makePublic(file.id);
  if (kind === 'image') await writeCache(file.id, data, mimeType);
  return register(file.id, { owned: true, public: shared, kind, name: file.name, mimeType: file.mimeType || mimeType, size: Number(file.size) || data.length, width, height, createdBy: userId });
}

// Big files (videos): a resumable upload session; the browser's chunks are passed on as they arrive (sendChunk)
export async function startResumable({ name, mimeType, size, folder = 'news' }) {
  return withFolder(folder, async (parent) => {
    const res = await fetch(`${UPLOAD_API}/files?uploadType=resumable&fields=${FILE_FIELDS}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${await accessToken()}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': mimeType,
        'X-Upload-Content-Length': String(size),
      },
      body: JSON.stringify({ name: safeName(name, `video-${Date.now()}`), parents: [parent] }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new HttpError(res.status === 404 ? 404 : 502, `Google Drive: ${data.error?.message || res.status}`);
    }
    const location = res.headers.get('location');
    if (!location) throw new HttpError(502, 'Google Drive did not start the upload. Please try again.');
    return location;
  });
}

// One chunk → { received } while more is expected, { file } when Drive has the whole file
export async function sendChunk(sessionUri, { data, start, total }) {
  if (!/^https:\/\/(www\.)?googleapis\.com\/upload\//.test(sessionUri)) throw new HttpError(400, 'Invalid upload session.');
  const end = start + data.length - 1;
  const res = await fetch(sessionUri, { method: 'PUT', headers: { 'Content-Range': `bytes ${start}-${end}/${total}` }, body: data, signal: AbortSignal.timeout(180_000) });
  if (res.status === 308) {
    const range = res.headers.get('range')?.match(/bytes=0-(\d+)/);
    return { received: range ? Number(range[1]) + 1 : 0 };
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(502, `Google Drive upload failed: ${body.error?.message || res.status}. Please try again.`);
  return { file: body };
}

export async function finishResumable(file, { kind = 'video', userId }) {
  const shared = await makePublic(file.id);
  const meta = file.videoMediaMetadata || file.imageMediaMetadata || {};
  return register(file.id, { owned: true, public: shared, kind, name: file.name, mimeType: file.mimeType, size: Number(file.size) || 0, width: meta.width, height: meta.height, createdBy: userId });
}

// ---------- reading files ----------

const cachePath = (id, ext) => path.join(/*turbopackIgnore: true*/ DRIVE_CACHE_DIR, `${id}.${ext}`);

async function writeCache(id, data, contentType) {
  try {
    await fs.mkdir(DRIVE_CACHE_DIR, { recursive: true });
    await fs.writeFile(cachePath(id, 'data'), data);
    await fs.writeFile(cachePath(id, 'type'), contentType);
  } catch (error) {
    console.warn('Drive cache write failed:', error.message);
  }
}

async function readCache(id) {
  try {
    const [data, contentType] = await Promise.all([fs.readFile(cachePath(id, 'data')), fs.readFile(cachePath(id, 'type'), 'utf8')]);
    return { data, contentType };
  } catch {
    return null;
  }
}

// Public download of an "Anyone with the link" file (no sign-in). HTML answers (not shared, quota page) count as failures.
async function publicFetch(id, resourceKey, { range, timeout } = {}) {
  const qs = new URLSearchParams({ id, export: 'download', confirm: 't', ...(resourceKey && { resourcekey: resourceKey }) });
  for (const url of [`https://drive.usercontent.google.com/download?${qs}`, `https://drive.google.com/uc?${qs}`]) {
    try {
      const res = await fetch(url, { headers: range ? { Range: range } : {}, redirect: 'follow', ...(timeout && { signal: AbortSignal.timeout(timeout) }) });
      if (res.ok && !/text\/html/i.test(res.headers.get('content-type') || '')) return res;
      await res.body?.cancel();
    } catch {
      /* try the next address */
    }
  }
  return null;
}

async function ownedFetch(id, { range, timeout } = {}) {
  try {
    const res = await fetch(`${API}/files/${id}?alt=media`, {
      headers: { Authorization: `Bearer ${await accessToken()}`, ...(range && { Range: range }) },
      ...(timeout && { signal: AbortSignal.timeout(timeout) }),
    });
    if (res.ok) return res;
    await res.body?.cancel();
  } catch {
    /* not connected any more — try the public link */
  }
  return null;
}

const fetchFile = async (doc, opts) => (doc.owned && (await ownedFetch(doc.fileId, opts))) || publicFetch(doc.fileId, doc.resourceKey, opts);

// Registered file (memoized 5 min; unknown ids 1 min, so random ids don't reach MongoDB every time)
async function registered(id) {
  const hit = memo.files.get(id);
  if (hit && Date.now() - hit.at < (hit.doc ? 300_000 : 60_000)) return hit.doc;
  await connectDB();
  const doc = await DriveFile.findOne({ fileId: id }).lean();
  if (memo.files.size > 5000) memo.files.clear();
  memo.files.set(id, { doc, at: Date.now() });
  return doc;
}

const IMAGE_TYPES = /^image\/(jpeg|png|webp|gif|avif)$/i;
const VIDEO_TYPES = /^video\//i;

// Image bytes, re-encoded for the web and cached. null when it can't be read.
async function loadImage(doc) {
  const cached = await readCache(doc.fileId);
  if (cached) return cached;
  const res = await fetchFile(doc, { timeout: 60_000 });
  if (!res) return null;
  const length = Number(res.headers.get('content-length'));
  if (length > MAX_LINK_IMAGE_BYTES) {
    await res.body?.cancel();
    return null;
  }
  const raw = Buffer.from(await res.arrayBuffer());
  const encoded = await encodeImage(raw, { maxEdge: CACHE_EDGE });
  if (!encoded) return null;
  await writeCache(doc.fileId, encoded.data, encoded.contentType);
  return { data: encoded.data, contentType: encoded.contentType, width: encoded.width, height: encoded.height };
}

// For GET /api/drive/file/<id> → { status, headers, body } or null (not registered / unreadable)
export async function openFile(id, { range } = {}) {
  const doc = await registered(id);
  if (!doc) return null;
  if (doc.kind === 'image') {
    const image = await loadImage(doc);
    if (!image) return null;
    return { status: 200, body: image.data, headers: { 'Content-Type': image.contentType, 'Content-Length': String(image.data.length), 'Cache-Control': 'public, max-age=604800, stale-while-revalidate=2592000' } };
  }
  const res = await fetchFile(doc, { range });
  let type = res?.headers.get('content-type') || '';
  if (!VIDEO_TYPES.test(type) && /octet-stream/i.test(type) && VIDEO_TYPES.test(doc.mimeType)) type = doc.mimeType;
  if (!res || !VIDEO_TYPES.test(type)) {
    await res?.body?.cancel();
    return null;
  }
  const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400' };
  for (const h of ['content-length', 'content-range']) if (res.headers.get(h)) headers[h.replace(/(^|-)\w/g, (c) => c.toUpperCase())] = res.headers.get(h);
  return { status: res.status === 206 ? 206 : 200, body: res.body, headers };
}

// ---------- files added from a share link ----------

const TYPE_BY_EXT = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.heic': 'image/heic', '.heif': 'image/heif',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.avi': 'video/x-msvideo', '.3gp': 'video/3gpp',
};
const SHARE_HELP ='In Google Drive: right-click the file → Share → General access → “Anyone with the link” → Copy link.';

// Share link → registered file info. `kind` ('image' | 'video') limits what's accepted.
export async function addLink(value, { kind: wanted, userId } = {}) {
  if (isDriveFolderLink(value)) throw new HttpError(400, `That is a folder link. Paste the links of the files inside it (one per line). ${SHARE_HELP}`);
  const parsed = parseDriveLink(value);
  if (!parsed) throw new HttpError(400, 'That is not a Google Drive file link.');
  await connectDB();
  const existing = await DriveFile.findOne({ fileId: parsed.id }).lean();
  if (existing) {
    if (wanted && existing.kind !== wanted) throw new HttpError(400, `That Drive file is a ${existing.kind}, not a ${wanted}.`);
    return info(existing);
  }

  const doc = { fileId: parsed.id, resourceKey: parsed.resourceKey, owned: false };
  const probe = await fetchFile(doc, { range: 'bytes=0-0', timeout: 30_000 });
  if (!probe) throw new HttpError(400, `This file can't be opened. ${SHARE_HELP}`);
  let type = (probe.headers.get('content-type') || '').split(';')[0].trim();
  const total = Number(probe.headers.get('content-range')?.split('/')[1]) || Number(probe.headers.get('content-length')) || 0;
  let name = '';
  try {
    name = decodeURIComponent(probe.headers.get('content-disposition')?.match(/filename\*?=(?:UTF-8'')?"?([^";]+)/i)?.[1] || '');
  } catch {
    /* odd file name — not needed */
  }
  await probe.body?.cancel();
  if (!/^(image|video)\//i.test(type)) type = TYPE_BY_EXT[path.extname(name).toLowerCase()] || type;

  const kind = IMAGE_TYPES.test(type) || /^image\//i.test(type) ? 'image' : VIDEO_TYPES.test(type) ? 'video' : null;
  if (!kind) throw new HttpError(400, `Only photos and videos can be added (this file is ${type || 'unknown'}).`);
  if (wanted && kind !== wanted) throw new HttpError(400, `That Drive file is a ${kind}, not a ${wanted}.`);

  let size = {};
  if (kind === 'image') {
    const image = await loadImage(doc);
    if (!image) throw new HttpError(400, 'That photo could not be read. Use a JPG, PNG or WebP photo (30 MB or smaller).');
    size = { width: image.width, height: image.height };
  }
  return register(parsed.id, { ...doc, public: true, kind, name: str(name, 200), mimeType: type, size: total, ...size, createdBy: userId });
}

// Picture Google made of a Drive video (first frame) → image bytes or null (not processed yet / not shared)
export async function videoThumbnail(id) {
  const doc = await registered(id);
  if (!doc) return null;
  const tries = [`https://drive.google.com/thumbnail?id=${id}&sz=w1280${doc.resourceKey ? `&resourcekey=${doc.resourceKey}` : ''}`];
  if (doc.owned) {
    try {
      const meta = await gjson(`${API}/files/${id}?fields=thumbnailLink`, { timeout: 20_000 });
      if (meta.thumbnailLink) tries.push(meta.thumbnailLink.replace(/=s\d+$/, '=s1280'));
    } catch {
      /* use the public address only */
    }
  }
  for (const url of tries) {
    try {
      const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20_000), headers: url.includes('googleusercontent') && doc.owned ? { Authorization: `Bearer ${await accessToken()}` } : {} });
      if (!res.ok || !/^image\//.test(res.headers.get('content-type') || '')) continue;
      const data = Buffer.from(await res.arrayBuffer());
      if (sniffImage(data)) return data;
    } catch {
      /* next */
    }
  }
  return null;
}

// ---------- connection (Settings → Google Drive) ----------

export async function isConnected() {
  try {
    const cfg = await config();
    return Boolean(cfg.clientId && cfg.clientSecret && cfg.refreshToken);
  } catch {
    return false;
  }
}

// For the dashboard. `check` also asks Google for the account and free space.
export async function status({ check = false, origin } = {}) {
  const cfg = await config({ fresh: true });
  const connected = Boolean(cfg.clientId && cfg.clientSecret && cfg.refreshToken);
  const result = {
    configured: Boolean(cfg.clientId && cfg.clientSecret),
    connected,
    clientId: cfg.clientId,
    hasSecret: Boolean(cfg.clientSecret),
    account: cfg.account,
    connectedAt: cfg.connectedAt,
    redirectUri: redirectUri(origin),
    origin: origin || siteOrigin(),
    folderUrl: cfg.folders.root ? `https://drive.google.com/drive/folders/${cfg.folders.root}` : '',
    folderName: ROOT_FOLDER_NAME,
    storage: null,
    error: '',
  };
  if (connected && check) {
    try {
      const about = await gjson(`${API}/about?fields=user(emailAddress,displayName),storageQuota(limit,usage)`, { timeout: 15_000 });
      result.account = { email: about.user?.emailAddress || '', name: about.user?.displayName || '' };
      result.storage = { limit: Number(about.storageQuota?.limit) || null, usage: Number(about.storageQuota?.usage) || 0 };
    } catch (error) {
      result.error = error.message;
    }
  }
  return result;
}

export async function saveCredentials(input = {}, { origin } = {}) {
  const clientId = str(input.clientId, 200);
  const clientSecret = str(input.clientSecret, 200);
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId)) throw new HttpError(400, 'The Client ID ends with “.apps.googleusercontent.com” — copy it from Google Cloud → APIs & Services → Credentials.');
  const cfg = await config({ fresh: true });
  if (!clientSecret && !cfg.clientSecret) throw new HttpError(400, 'Paste the Client secret too.');
  const patch = { clientId, ...(clientSecret && { clientSecretEnc: encryptSecret(clientSecret) }) };
  // Another OAuth client → the old connection doesn't belong to it
  if (cfg.clientId && cfg.clientId !== clientId) Object.assign(patch, { refreshTokenEnc: '', account: null, connectedAt: null });
  await saveConfig(patch);
  return status({ origin });
}

export async function authUrl(state, origin) {
  const cfg = await config({ fresh: true });
  if (!cfg.clientId || !cfg.clientSecret) throw new HttpError(400, 'Save the Client ID and Client secret first.');
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri(origin),
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline',
    prompt: 'consent', // always returns a refresh token
    include_granted_scopes: 'true',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export async function finishAuth(code, origin) {
  const cfg = await config({ fresh: true });
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: cfg.clientId, client_secret: cfg.clientSecret, redirect_uri: redirectUri(origin), grant_type: 'authorization_code' }),
    signal: AbortSignal.timeout(20_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(400, `Google refused the connection: ${data.error_description || data.error || res.status}`);
  if (!data.refresh_token) throw new HttpError(400, 'Google did not give long-term access. Remove the app at myaccount.google.com/permissions and connect again.');
  if (!String(data.scope || '').includes(SCOPE)) throw new HttpError(400, 'Drive access was not allowed. Connect again and tick “See, edit, create and delete only the specific Google Drive files you use with this app”.');
  await saveConfig({ refreshTokenEnc: encryptSecret(data.refresh_token), connectedAt: new Date(), folders: {}, account: null });
  memo.token = '';
  const checked = await status({ check: true, origin });
  if (checked.account) await saveConfig({ account: checked.account });
  return checked;
}

export async function disconnect({ origin } = {}) {
  const cfg = await config({ fresh: true });
  if (cfg.refreshToken) {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(cfg.refreshToken)}`, { method: 'POST', signal: AbortSignal.timeout(10_000) }).catch(() => {});
  }
  await saveConfig({ refreshTokenEnc: '', account: null, connectedAt: null });
  memo.token = '';
  return status({ origin });
}
