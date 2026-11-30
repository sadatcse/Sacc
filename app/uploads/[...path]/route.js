import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { Readable } from 'node:stream';
import { locateUpload } from '@/server/services/upload.service';

// Serves uploaded images and videos from UPLOAD_DIR (see src/server/services/upload.service.js). File names are
// unique, so they can be cached forever. Videos are streamed and support Range requests (seeking, iPhone Safari).
const HEADERS = { 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Accept-Ranges': 'bytes' };

function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header || '');
  if (!m || (!m[1] && !m[2])) return null;
  let start = m[1] ? Number(m[1]) : size - Number(m[2]);
  let end = m[1] && m[2] ? Number(m[2]) : size - 1;
  start = Math.max(0, start);
  end = Math.min(end, size - 1);
  return start <= end ? { start, end } : 'invalid';
}

export async function GET(req, { params }) {
  const { path } = await params;
  const found = await locateUpload(path);
  if (!found) return new Response('Not found', { status: 404 });
  const { file, size, contentType, video } = found;

  if (!video) {
    return new Response(await fsp.readFile(file), { headers: { ...HEADERS, 'Content-Type': contentType, 'Content-Length': String(size) } });
  }

  const range = parseRange(req.headers.get('range'), size);
  if (range === 'invalid') return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  const { start, end } = range || { start: 0, end: size - 1 };
  const stream = Readable.toWeb(fs.createReadStream(file, { start, end }));
  return new Response(stream, {
    status: range ? 206 : 200,
    headers: {
      ...HEADERS,
      'Content-Type': contentType,
      'Content-Length': String(end - start + 1),
      ...(range && { 'Content-Range': `bytes ${start}-${end}/${size}` }),
    },
  });
}
