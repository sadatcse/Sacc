import { route } from '@/server/http';
import * as requests from '@/server/controllers/alumni-request.controller';

export const POST = route(requests.convertExecutive, { roles: ['admin'] });
// Undo the conversion: removes the alumni entry, a converted login becomes a student login again
export const DELETE = route(requests.revertExecutive, { roles: ['admin'] });
