import { route } from '@/server/http';
import * as drive from '@/server/controllers/drive.controller';

export const dynamic = 'force-dynamic';

// Admin: opens Google's "allow access to Drive" page
export const GET = route(drive.connect, { roles: ['admin'] });
