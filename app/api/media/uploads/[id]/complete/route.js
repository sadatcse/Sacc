import { route } from '@/server/http';
import * as media from '@/server/controllers/media.controller';

// Admin: finish a chunked video upload → { url, provider, driveId?, size, mimeType }
export const POST = route(media.complete, { roles: ['admin'] });
