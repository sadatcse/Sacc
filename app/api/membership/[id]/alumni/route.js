import { route } from '@/server/http';
import * as membership from '@/server/controllers/membership.controller';

// Admin: Dashboard → Membership → Convert to Alumni
export const POST = route(membership.convertToAlumni, { roles: ['admin'] });
