import { route } from '@/server/http';
import { getMemberCardData } from '@/server/services/member-card.service';
import { memberCardResponse } from '@/lib/member-card';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Signed-in approved member: their membership card as a PNG (?download=1 → save as file)
export const GET = route(
  async ({ query, session }) => memberCardResponse(await getMemberCardData(session._id), { download: query.get('download') }),
  { auth: true }
);
