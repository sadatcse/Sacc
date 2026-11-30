import { route } from '@/server/http';
import * as drive from '@/server/controllers/drive.controller';

export const dynamic = 'force-dynamic';

// Google returns here after "Connect Google Drive" (add this address to the OAuth client's redirect URIs)
export const GET = route(drive.callback, { roles: ['admin'] });
