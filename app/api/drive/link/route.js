import { route } from '@/server/http';
import * as drive from '@/server/controllers/drive.controller';

// Admin: { url, kind? } → add a shared Google Drive photo / video
export const POST = route(drive.addLink, { roles: ['admin'] });
