import { ok, readJson, route } from '@/server/http';
import { getOwnMembership, updateOwnMembership } from '@/server/services/member-self.service';

export const dynamic = 'force-dynamic';

// Signed-in approved member: their own Join form details (Account → Profile → Membership details)
export const GET = route(async ({ session }) => ok(await getOwnMembership(session._id)), { auth: true });
export const PUT = route(async ({ req, session }) => ok(await updateOwnMembership(session._id, await readJson(req)), 'Membership details saved.'), { auth: true });
