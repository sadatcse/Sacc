import { route } from '@/server/http';
import * as gallery from '@/server/controllers/gallery.controller';

// Admin: { links: [Google Drive share links], album? } → gallery photos shown from Drive
export const POST = route(gallery.addFromDrive, { roles: ['admin'] });
