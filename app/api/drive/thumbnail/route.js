import { route } from '@/server/http';
import * as media from '@/server/controllers/media.controller';

// Admin: { id, target? } → Google Drive's picture of a video, saved as a photo → { url }
export const POST = route(media.driveThumbnail, { roles: ['admin'] });
