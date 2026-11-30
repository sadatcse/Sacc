import { route } from '@/server/http';
import * as media from '@/server/controllers/media.controller';

// Admin: one 5 MB piece (multipart: offset, chunk) · DELETE cancels the upload
export const POST = route(media.chunk, { roles: ['admin'] });
export const DELETE = route(media.abort, { roles: ['admin'] });
