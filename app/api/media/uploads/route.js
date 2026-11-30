import { route } from '@/server/http';
import * as media from '@/server/controllers/media.controller';

// Admin: start a chunked video upload { name, size, type, target: 'local' | 'drive' }
export const POST = route(media.start, { roles: ['admin'] });
