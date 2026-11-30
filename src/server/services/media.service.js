// Video uploads (Dashboard → News & Events → Photos & videos), sent by the browser in 5 MB pieces so no single
// request is big (cPanel / proxies limit request sizes) and a dropped connection only repeats one piece.
//   1. start({ name, size, type, target })  → { id, chunkSize, received: 0 }
//   2. chunk(id, { offset, chunk })          → { received }   (repeat; the reply always says where to continue)
//   3. complete(id)                          → { url, provider, driveId?, size, mimeType }
// target 'local' → pieces are appended in UPLOAD_DIR/.tmp, the finished file moves to UPLOAD_DIR/videos/<yyyy>/<mm>/
// target 'drive' → each piece is passed straight on to a Google Drive resumable upload (nothing big stays here)
// Upload state lives in a small JSON file next to the pieces, so it works with several server processes.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { TMP_DIR } from '@/lib/upload-dir';
import { newUploadPath, storeImage } from '@/server/services/upload.service';
import * as drive from '@/server/services/drive.service';
import { HttpError } from '@/server/http';
import { str } from '@/server/validate';

export const CHUNK_BYTES = 5 * 1024 * 1024; // a multiple of 256 KB, as Google Drive requires
export const MAX_VIDEO_BYTES = (Number(process.env.MAX_VIDEO_MB) || 500) * 1024 * 1024;
const STALE_MS = 24 * 60 * 60 * 1000;
const ID = /^[a-f0-9]{32}$/;
const VIDEO_EXT = { '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.3gp': 'video/3gpp', '.ogv': 'video/ogg' };

const metaFile = (id) => path.join(TMP_DIR, `${id}.json`);
const partFile = (id) => path.join(TMP_DIR, `${id}.part`);

// Real video type from the first bytes → { ext, type } or null
function sniffVideo(buf, fileExt) {
  if (buf.length >= 12 && ['ftyp', 'moov', 'mdat', 'wide', 'free', 'skip'].includes(buf.toString('ascii', 4, 8))) {
    const brand = buf.toString('ascii', 4, 8) === 'ftyp' ? buf.toString('ascii', 8, 12) : '';
    if (brand === 'qt  ' || (!brand && fileExt === '.mov')) return { ext: '.mov', type: 'video/quicktime' };
    if (brand.startsWith('3g')) return { ext: '.3gp', type: 'video/3gpp' };
    return { ext: '.mp4', type: 'video/mp4' };
  }
  if (buf.length >= 4 && buf.readUInt32BE(0) === 0x1a45dfa3) {
    return buf.subarray(0, 64).includes('webm') ? { ext: '.webm', type: 'video/webm' } : { ext: '.mkv', type: 'video/x-matroska' };
  }
  if (buf.toString('ascii', 0, 4) === 'OggS') return { ext: '.ogv', type: 'video/ogg' };
  return null;
}

async function load(id, session) {
  if (!ID.test(String(id))) throw new HttpError(400, 'Invalid upload id.');
  let meta;
  try {
    meta = JSON.parse(await fs.readFile(metaFile(id), 'utf8'));
  } catch {
    throw new HttpError(404, 'This upload has expired — please choose the video again.');
  }
  if (String(meta.userId) !== String(session._id)) throw new HttpError(403, 'This upload belongs to another account.');
  return meta;
}

const save = (meta) => fs.writeFile(metaFile(meta.id), JSON.stringify(meta));

// Uploads left unfinished for a day are removed
async function cleanStale() {
  try {
    const now = Date.now();
    for (const name of await fs.readdir(TMP_DIR)) {
      const file = path.join(TMP_DIR, name);
      const stat = await fs.stat(file).catch(() => null);
      if (stat && now - stat.mtimeMs > STALE_MS) await fs.rm(file, { force: true });
    }
  } catch {
    /* nothing to clean */
  }
}

export async function start(input = {}, { session }) {
  const name = str(input.name, 200) || 'video.mp4';
  const ext = path.extname(name).toLowerCase();
  const size = Number(input.size);
  const target = input.target === 'drive' ? 'drive' : 'local';
  if (!VIDEO_EXT[ext] && !/^video\//.test(str(input.type, 60))) throw new HttpError(400, 'Choose a video file (MP4, MOV, WebM…).');
  if (!Number.isInteger(size) || size <= 0) throw new HttpError(400, 'The video file is empty.');
  if (size > MAX_VIDEO_BYTES) throw new HttpError(400, `The video must be ${Math.round(MAX_VIDEO_BYTES / 1024 / 1024)} MB or smaller.`);
  const type = /^video\/[\w.+-]+$/.test(str(input.type, 60)) ? str(input.type, 60) : VIDEO_EXT[ext] || 'video/mp4';

  await fs.mkdir(TMP_DIR, { recursive: true });
  cleanStale();
  const id = crypto.randomBytes(16).toString('hex');
  const meta = { id, userId: String(session._id), name, ext, size, type, target, received: 0, createdAt: Date.now() };
  if (target === 'drive') meta.sessionUri = await drive.startResumable({ name, mimeType: type, size, folder: 'news' });
  else await fs.writeFile(partFile(id), Buffer.alloc(0));
  await save(meta);
  return { id, chunkSize: CHUNK_BYTES, received: 0, maxBytes: MAX_VIDEO_BYTES };
}

// multipart: offset, chunk
export async function chunk(id, form, { session }) {
  const meta = await load(id, session);
  const offset = Number(form.get('offset'));
  const piece = form.get('chunk');
  if (!piece || typeof piece === 'string') throw new HttpError(400, 'Missing video piece.');
  // Out of order or repeated (a retry after a lost reply): tell the browser where to continue
  if (offset !== meta.received || meta.received >= meta.size) return { received: meta.received };

  const data = Buffer.from(await piece.arrayBuffer());
  const last = offset + data.length >= meta.size;
  if (!data.length || data.length > CHUNK_BYTES || (!last && data.length !== CHUNK_BYTES) || offset + data.length > meta.size) {
    throw new HttpError(400, 'Invalid video piece size.');
  }
  if (offset === 0) {
    const kind = sniffVideo(data, meta.ext);
    if (!kind) throw new HttpError(400, 'That file is not a video we can use. Use MP4 (best), MOV or WebM.');
    meta.ext = kind.ext;
    if (meta.target === 'local') meta.type = kind.type;
  }

  if (meta.target === 'drive') {
    const result = await drive.sendChunk(meta.sessionUri, { data, start: offset, total: meta.size });
    if (result.file) {
      meta.driveFile = result.file;
      meta.received = meta.size;
    } else {
      meta.received = result.received;
    }
  } else {
    await fs.appendFile(partFile(id), data);
    meta.received += data.length;
  }
  await save(meta);
  return { received: meta.received };
}

export async function complete(id, { session }) {
  const meta = await load(id, session);
  if (meta.result) return meta.result;
  if (meta.received !== meta.size) throw new HttpError(400, 'The video has not finished uploading yet.');

  let result;
  if (meta.target === 'drive') {
    if (!meta.driveFile?.id) throw new HttpError(400, 'Google Drive has not confirmed the video yet — please try again.');
    const file = await drive.finishResumable(meta.driveFile, { kind: 'video', userId: session._id });
    result = { url: file.src, provider: 'drive', driveId: file.id, public: file.public, size: meta.size, mimeType: file.mimeType || meta.type, width: file.width, height: file.height, name: meta.name };
  } else {
    const { size } = await fs.stat(partFile(id));
    if (size !== meta.size) throw new HttpError(400, 'The uploaded video is incomplete — please upload it again.');
    const target = await newUploadPath('videos', meta.ext);
    await fs.rename(partFile(id), target.file);
    result = { url: target.url, provider: 'local', size: meta.size, mimeType: meta.type, name: meta.name };
  }
  await fs.rm(metaFile(id), { force: true });
  return result;
}

export async function abort(id, { session }) {
  await load(id, session);
  await Promise.all([fs.rm(metaFile(id), { force: true }), fs.rm(partFile(id), { force: true })]);
}

// Google's picture of a Drive video → stored like any uploaded photo ({ url })
export async function driveThumbnail(input = {}, { session }) {
  const id = str(input.id, 200);
  const data = await drive.videoThumbnail(id);
  if (!data) throw new HttpError(404, 'Google Drive has no picture for this video yet (it can take a few minutes after uploading). Pick a frame or upload a picture instead.');
  return storeImage(data, { folder: 'news', target: input.target === 'drive' ? 'drive' : 'local', name: 'video-thumbnail.jpg', userId: session._id });
}
