import { route } from '@/server/http';
import * as membership from '@/server/controllers/membership.controller';

// Admin: Dashboard → Membership → Add to Executives
export const POST = route(membership.addToExecutives, { roles: ['admin'] });
