import * as drive from '@/server/controllers/drive.controller';

export const dynamic = 'force-dynamic';

// Public: a registered Google Drive photo (cached, re-encoded) or video (streamed, supports seeking)
export async function GET(req, { params }) {
  const { id } = await params;
  return drive.file(req, id);
}
