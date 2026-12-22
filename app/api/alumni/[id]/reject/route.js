import { route } from '@/server/http';
import * as alumni from '@/server/controllers/alumni.controller';

// Dashboard → Alumni → Reject { reason } — pending entries only; the reason is emailed
export const POST = route(alumni.reject, { roles: ['admin'] });
