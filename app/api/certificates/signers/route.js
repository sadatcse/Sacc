import { route } from '@/server/http';
import * as certificates from '@/server/controllers/certificate.controller';

export const dynamic = 'force-dynamic';

// Who signs a year's student executive certificates: { year, signers: [{ executive, role? }] }
export const PUT = route(certificates.saveSigners, { roles: ['admin'] });
