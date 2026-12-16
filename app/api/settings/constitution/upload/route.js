import { route, ok, HttpError } from '@/server/http';
import { uploadConstitutionPdf } from '@/server/services/settings.service';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

// Admin: multipart { lang: 'bangla' | 'english', file: PDF } → uploaded to Google Drive, link saved (Dashboard → Constitution)
export const POST = route(
  async ({ req, session }) => {
    let form;
    try {
      form = await req.formData();
    } catch {
      throw new HttpError(400, 'Send the PDF as multipart form data.');
    }
    const saved = await uploadConstitutionPdf(String(form.get('lang') || ''), form.get('file'), { userId: session._id });
    return ok(saved, 'PDF uploaded to Google Drive and the link saved.');
  },
  { roles: ['admin'] }
);
