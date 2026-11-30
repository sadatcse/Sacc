// Google Drive links and media paths, shared by the dashboard (client) and the API (server).
//
// Every Drive file the site shows is served through this site at /api/drive/file/<fileId> (photos are cached on the
// server, videos stream with seeking). Drive videos play in Google's own player on public pages, so they don't use
// this server's bandwidth.

const ID = /^[\w-]{20,200}$/;

// Any Drive share link (or a bare file id) → { id, resourceKey } or null
//   https://drive.google.com/file/d/<id>/view?usp=sharing     https://drive.google.com/open?id=<id>
//   https://drive.google.com/uc?id=<id>&export=download        https://lh3.googleusercontent.com/d/<id>
//   https://drive.usercontent.google.com/download?id=<id>      https://docs.google.com/uc?id=<id>
export function parseDriveLink(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  if (ID.test(text)) return { id: text, resourceKey: '' };
  let url;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (!/^((drive|docs|drive\.usercontent)\.google\.com|([\w-]+\.)*googleusercontent\.com)$/i.test(url.hostname)) return null;
  const fromPath = url.pathname.match(/\/(?:file\/(?:u\/\d+\/)?d|d)\/([\w-]{20,200})/);
  const id = fromPath?.[1] || url.searchParams.get('id') || '';
  if (!ID.test(id)) return null;
  return { id, resourceKey: (url.searchParams.get('resourcekey') || '').replace(/[^\w-]/g, '').slice(0, 100) };
}

export const isDriveFolderLink = (value) => /drive\.google\.com\/(drive\/(u\/\d+\/)?folders|folderview)/i.test(String(value ?? ''));

// Path of a Drive file on this site
export const driveSrc = (id) => `/api/drive/file/${id}`;

// /api/drive/file/<id> → <id>, anything else → ''
export const driveIdFromSrc = (src) => String(src ?? '').match(/^\/api\/drive\/file\/([\w-]{20,200})(?:[/?#]|$)/)?.[1] || '';

// Google's video player for a Drive file (works for files shared "Anyone with the link")
export const drivePreviewUrl = (id) => `https://drive.google.com/file/d/${id}/preview`;

export const isDriveId = (id) => ID.test(String(id ?? ''));
