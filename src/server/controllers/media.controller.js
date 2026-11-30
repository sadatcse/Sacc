import { HttpError, created, ok, readJson } from '@/server/http';
import * as media from '@/server/services/media.service';

// Admin: chunked video uploads (see src/server/services/media.service.js)
export async function start({ req, session }) {
  return created(await media.start(await readJson(req), { session }));
}

export async function chunk({ req, params, session }) {
  let form;
  try {
    form = await req.formData();
  } catch {
    throw new HttpError(400, 'Send the video piece as multipart form data.');
  }
  return ok(await media.chunk(params.id, form, { session }));
}

export async function complete({ params, session }) {
  return ok(await media.complete(params.id, { session }), 'Video uploaded.');
}

export async function abort({ params, session }) {
  await media.abort(params.id, { session });
  return ok(undefined, 'Upload cancelled.');
}

// { id: driveFileId, target? } → Google's picture of the video, stored as a photo
export async function driveThumbnail({ req, session }) {
  return ok(await media.driveThumbnail(await readJson(req), { session }), 'Thumbnail made from Google Drive.');
}
