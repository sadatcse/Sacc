import { FaFilePdf, FaDownload, FaBookOpen } from 'react-icons/fa';
import DarkPageHeader from '@/components/ui/DarkPageHeader';
import { siteConfig } from '@/config/site';
import { getSetting } from '@/server/services/settings.service';

export const metadata = {
  alternates: { canonical: '/constitution' },
  title: 'Constitution',
  description: `The Constitution and Guidelines of the ${siteConfig.name}, in Bangla and English.`,
};

// Reads the PDF links from Dashboard → Settings → Constitution on every request
export const dynamic = 'force-dynamic';

// Navbar → Constitution: the visitor picks Bangla or English; each opens that PDF. A language without a link is hidden.
const VERSIONS = [
  {
    lang: 'bn',
    label: 'বাংলা',
    title: 'সংবিধান ও নির্দেশিকা',
    note: 'বাংলায় পড়ুন',
    key: 'bangla',
    file: 'SACC-Constitution-Bangla.pdf',
  },
  {
    lang: 'en',
    label: 'English',
    title: 'Constitution and Guidelines',
    note: 'Read in English',
    key: 'english',
    file: 'SACC-Constitution-English.pdf',
  },
];

export default async function Page() {
  const links = await getSetting('constitution');
  const versions = VERSIONS.map((v) => ({ ...v, href: links[v.key] })).filter((v) => v.href);
  // Files on this site can be saved with a nice name; outside links (Google Drive…) just open
  const local = (href) => href.startsWith('/');

  return (
    <div className="min-h-[70vh] bg-canvas text-body">
      <DarkPageHeader
        title="Club"
        accent="Constitution"
        subtitle="The Constitution and Guidelines of the South Asia Computer Club, approved in December 2026. Which language would you like to read it in?"
        breadcrumbs={[{ label: 'Constitution' }]}
      />
      <div className="container max-w-3xl py-12">
        <p className="mb-6 text-center text-sm font-medium text-muted">Choose a language · ভাষা বেছে নিন</p>
        {!versions.length && <p className="text-center text-sm text-muted">The constitution will be published here soon.</p>}
        <div className={versions.length > 1 ? 'grid gap-5 sm:grid-cols-2' : 'mx-auto grid max-w-sm gap-5'}>
          {versions.map((v) => (
            <div key={v.lang} lang={v.lang} className="flex flex-col rounded-2xl border border-line/10 bg-surface p-6 text-center shadow-sm transition hover:border-orange-500/40 hover:shadow-md">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-orange-500/10 text-2xl text-orange-600 dark:text-orange-400">
                <FaBookOpen aria-hidden />
              </span>
              <p className="mt-4 text-2xl font-bold text-ink">{v.label}</p>
              <p className="mt-1 text-sm text-muted">{v.title}</p>
              <div className="mt-6 flex flex-col gap-2">
                <a href={v.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-600 to-orange-500 px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90">
                  <FaFilePdf aria-hidden /> {v.note}
                </a>
                <a href={v.href} {...(local(v.href) ? { download: v.file } : { target: '_blank', rel: 'noopener noreferrer' })} className="inline-flex items-center justify-center gap-2 rounded-lg border border-line/15 px-4 py-2.5 text-sm font-medium text-body hover:border-orange-500/60 hover:text-ink">
                  <FaDownload aria-hidden /> Download PDF
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
