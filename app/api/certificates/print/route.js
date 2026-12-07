import { route } from '@/server/http';
import * as certificates from '@/server/controllers/certificate.controller';

export const dynamic = 'force-dynamic';

// Every issued (not revoked) certificate of a committee year in one PDF (?year=2026 · ?download=1)
export const GET = route(certificates.yearPdf, { roles: ['admin'] });
