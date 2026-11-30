import { route } from '@/server/http';
import * as drive from '@/server/controllers/drive.controller';

export const dynamic = 'force-dynamic';

// Admin: Google Drive connection (Dashboard → Settings → Google Drive)
export const GET = route(drive.status, { roles: ['admin'] });
export const PUT = route(drive.saveCredentials, { roles: ['admin'] });
export const DELETE = route(drive.disconnect, { roles: ['admin'] });
