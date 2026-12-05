// Image uploads for every photo field (news covers and article images, executive / alumni / profile photos,
// About page photo…). Files are re-encoded to WebP (when sharp is available) and saved either
//   on this server — UPLOAD_DIR (default <app>/uploads), served by app/uploads/[...path]/route.js at
//                     /uploads/<folder>/<yyyy>/<mm>/<name>.webp
//   or in Google Drive (admins, `target: 'drive'`) — served at /api/drive/file/<id> (src/server/services/drive.service.js)
// Not in public/: Next.js only serves public files that existed at build time, so runtime uploads (cPanel) live
// outside it. Keep the uploads folder when you redeploy — it's the only copy of the pictures and videos.
// Videos are uploaded in chunks by src/server/services/media.service.js and stored in UPLOAD_DIR/videos.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HttpError } from '@/server/http';
import { str } from '@/server/validate';
import { encodeImage } from '@/lib/image-encode';
import { uploadPreset } from '@/lib/upload-presets';
import { UPLOAD_DIR } from '@/lib/upload-dir';
import { uploadBuffer } from '@/server/services/drive.service';
import { cloudinaryEnabled, uploadImageBuffer } from '@/server/services/cloudinary.service';

export { UPLOAD_DIR };
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // before re-encoding

// Folder → longest side after re-encoding. Members (non-admins) may only upload their own profile photo.
export const UPLOAD_FOLDERS = {
  news: 2000,
  about: 2000,
  general: 2000,
  projects: 1600,
  executives: 800, // + quality range in src/lib/upload-presets.js
  alumni: 1000,
  profiles: 1000,
};
const MEMBER_FOLDERS = ['profiles'];

const IMAGE_TYPES = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.avif': 'image/avif' };
const VIDEO_TYPES = { '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.ogv': 'video/ogg', '.3gp': 'video/3gpp' };

// New unique path inside UPLOAD_DIR: <folder>/<yyyy>/<mm>/<name><ext> → { dir (absolute), file (absolute), url }
export async function newUploadPath(folder, ext) {
  const now = new Date();
  const parts = [folder, String(now.getFullYear()), String(now.getMonth() + 1).padStart(2, '0')];
  const name = `${now.getTime().toString(36)}-${crypto.randomBytes(5).toString('hex')}${ext}`;
  const dir = path.join(UPLOAD_DIR, ...parts);
  await fs.mkdir(dir, { recursive: true });
  return { dir, file: path.join(dir, name), url: `/uploads/${[...parts, name].join('/')}` };
}

// Image bytes → stored picture { url, width, height, size, provider, driveId? }.
// target 'drive' puts it in Google Drive (admins only — checked by the caller).
export async function storeImage(buffer, { folder = 'general', target = 'local', name = '', userId } = {}) {
  const maxEdge = UPLOAD_FOLDERS[folder] || 2000;
  // Folders with a preset (executives…) get a size + quality range (src/lib/upload-presets.js)
  const preset = uploadPreset(folder);
  const options = preset ? { maxEdge: preset.maxEdge, quality: preset.maxQuality, minQuality: preset.minQuality, maxBytes: preset.maxBytes } : { maxEdge };
  // WebP via sharp; on servers without sharp the original JPEG / PNG / WebP / GIF is kept (src/lib/image-encode.js)
  const encoded = await encodeImage(buffer, options);
  if (!encoded) throw new HttpError(400, 'That file is not an image we can read. Use JPG, PNG, WebP or GIF.');
  if (target === 'drive') {
    const base = str(name, 100).replace(/\.[^.]+$/, '') || `${folder}-photo`;
    const file = await uploadBuffer({ data: encoded.data, name: `${base}${encoded.ext}`, mimeType: encoded.contentType, folder: folder === 'news' ? 'news' : 'general', kind: 'image', width: encoded.width, height: encoded.height, userId });
    return { url: file.src, width: encoded.width, height: encoded.height, size: encoded.data.length, provider: 'drive', driveId: file.id };
  }
  // CLOUDINARY_URL set → "This website" uploads go to Cloudinary, not the server's disk (cloudinary.service.js)
  if (cloudinaryEnabled()) {
    try {
      const up = await uploadImageBuffer(encoded.data, { folder });
      return { url: up.url, width: up.width || encoded.width, height: up.height || encoded.height, size: up.size || encoded.data.length, provider: 'cloudinary', publicId: up.publicId };
    } catch (error) {
      console.error('Cloudinary upload failed:', error?.message || error);
      throw new HttpError(502, 'Could not save the image to Cloudinary. Please try again.');
    }
  }
  const { file, url } = await newUploadPath(folder, encoded.ext);
  await fs.writeFile(file, encoded.data);
  return { url, width: encoded.width, height: encoded.height, size: encoded.data.length, provider: 'local' };
}

// multipart: file, folder?, target? ('local' | 'drive') → { url, width, height, size, provider }
export async function saveImage(form, { session }) {
  const file = form.get('file');
  if (!file || typeof file === 'string' || !file.size) throw new HttpError(400, 'Choose an image to upload.');
  if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(400, 'The image must be 10 MB or smaller.');
  const folder = UPLOAD_FOLDERS[str(form.get('folder'), 20)] ? str(form.get('folder'), 20) : 'general';
  if (session.role !== 'admin' && !MEMBER_FOLDERS.includes(folder)) throw new HttpError(403, 'You can only upload your profile photo.');
  const target = str(form.get('target'), 10) === 'drive' ? 'drive' : 'local';
  if (target === 'drive' && session.role !== 'admin') throw new HttpError(403, 'Only admins can upload to Google Drive.');
  return storeImage(Buffer.from(await file.arrayBuffer()), { folder, target, name: file.name, userId: session._id });
}

// /uploads/<...parts> → { file (absolute path), size, contentType, video } or null
// (only plain names inside UPLOAD_DIR, images and videos only, never the hidden .tmp / .drive-cache folders)
export async function locateUpload(parts = []) {
  if (!parts.length || parts.some((p) => !/^[\w.-]+$/.test(p) || p.startsWith('.'))) return null;
  const full = path.resolve(UPLOAD_DIR, ...parts);
  if (!full.startsWith(UPLOAD_DIR + path.sep)) return null;
  const ext = path.extname(full).toLowerCase();
  const contentType = IMAGE_TYPES[ext] || VIDEO_TYPES[ext];
  if (!contentType) return null;
  try {
    const stat = await fs.stat(full);
    if (!stat.isFile()) return null;
    return { file: full, size: stat.size, contentType, video: Boolean(VIDEO_TYPES[ext]) };
  } catch {
    return null;
  }
}
