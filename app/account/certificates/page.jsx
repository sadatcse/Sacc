import Link from 'next/link';
import { redirect } from 'next/navigation';
import { FaCertificate, FaFilePdf, FaDownload, FaCheckCircle, FaAward, FaIdBadge } from 'react-icons/fa';
import { getServerSession } from '@/lib/auth-guard';
import { getCertificatesForUser } from '@/server/services/certificate.service';
import { getEventCertificatesForUser } from '@/server/services/event-certificate.service';
import { getMemberCardSummary } from '@/server/services/member-card.service';
import { formatCalendarDate } from '@/lib/utils';
import EmptyState from '@/components/ui/EmptyState';

export const metadata = { title: 'Certificates' };
export const dynamic = 'force-dynamic';

// The signed-in member's / alumnus' certificates, found automatically:
//   executive committee — their executive profile (linked login or the same student ID)
//   events — issued to their email, or with their student ID in "Institution / student ID"
// plus a shareable membership card (PNG) for approved club members.
export default async function Page() {
  const session = await getServerSession();
  if (!session) redirect('/login?from=/account/certificates');
  const [executive, events, card] = await Promise.all([
    getCertificatesForUser(session._id),
    getEventCertificatesForUser(session._id),
    getMemberCardSummary(session._id),
  ]);

  return (
    <>
      <h1 className="mb-1 text-xl font-bold text-ink">Certificates</h1>
      <p className="mb-6 text-sm text-muted">Certificates issued to your student ID or email show up here automatically.</p>

      {card && <MemberCard card={card} />}

      {!executive.length && !events.length ? (
        <EmptyState
          title="No certificates yet"
          description="When the club issues you a certificate for an event or for serving on the executive committee, it will appear here. Missing one? Ask the club to check that your student ID or email is on it."
        />
      ) : (
        <div className="space-y-8">
          {executive.length > 0 && (
            <Section title="Executive committee">
              {executive.map((c) => (
                <CertCard
                  key={c.code}
                  icon={FaCertificate}
                  title={`Executive Committee ${c.year}`}
                  lines={[c.role, c.issuedOn && `Issued ${formatCalendarDate(c.issuedOn)}`]}
                  code={c.code}
                  pdfUrl={c.pdfUrl}
                  verifyUrl={c.verifyUrl}
                />
              ))}
            </Section>
          )}
          {events.length > 0 && (
            <Section title="Events">
              {events.map((c) => (
                <CertCard
                  key={c.code}
                  icon={FaAward}
                  title={c.event}
                  badge={c.typeLabel}
                  lines={[c.title, c.detail, c.date]}
                  code={c.code}
                  pdfUrl={c.pdfUrl}
                  verifyUrl={c.verifyUrl}
                />
              ))}
            </Section>
          )}
        </div>
      )}
    </>
  );
}

function Section({ title, children }) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-subtle">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function CertCard({ icon: Icon, title, badge, lines, code, pdfUrl, verifyUrl }) {
  return (
    <div className="flex flex-col rounded-xl border border-line/10 bg-surface p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400"><Icon aria-hidden /></span>
        <div className="min-w-0">
          <p className="font-semibold text-ink">{title}</p>
          {badge && <span className="mt-1 inline-block rounded-full bg-orange-500/10 px-2 py-0.5 text-xs font-medium text-orange-700 dark:text-orange-300">{badge}</span>}
          {lines.filter(Boolean).map((line) => <p key={line} className="text-sm text-muted">{line}</p>)}
          <p className="mt-1 font-mono text-xs text-subtle">{code}</p>
        </div>
      </div>
      <div className="mt-auto flex flex-wrap gap-4 pt-4 text-sm font-medium">
        <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-orange-600 hover:underline dark:text-orange-400">
          <FaFilePdf aria-hidden /> View
        </a>
        <a href={`${pdfUrl}?download=1`} className="inline-flex items-center gap-1.5 text-muted hover:text-orange-600 dark:hover:text-orange-400">
          <FaDownload aria-hidden /> Download PDF
        </a>
        <Link href={verifyUrl} className="inline-flex items-center gap-1.5 text-muted hover:text-orange-600 dark:hover:text-orange-400">
          <FaCheckCircle aria-hidden /> Verify page
        </Link>
      </div>
    </div>
  );
}

function MemberCard({ card }) {
  return (
    <section className="mb-8 overflow-hidden rounded-xl border border-line/10 bg-surface">
      <div className="grid gap-6 p-5 sm:grid-cols-[220px_1fr] sm:p-6">
        {/* eslint-disable-next-line @next/next/no-img-element -- generated per user, not optimisable */}
        <img src="/api/membership/card" alt={`Membership card of ${card.name}`} width={1080} height={1350} className="mx-auto w-full max-w-[220px] rounded-lg border border-line/10 shadow-md" />
        <div className="flex flex-col justify-center">
          <p className="flex items-center gap-2 text-lg font-semibold text-ink"><FaIdBadge className="text-orange-500" aria-hidden /> Membership card</p>
          <p className="mt-1 text-sm text-muted">
            Your club membership card with your photo and Member ID. Download it as a picture and share it on Facebook, Instagram or anywhere else.
          </p>
          {card.expired && <p className="mt-2 text-sm font-medium text-red-600 dark:text-red-400">Your membership has expired. Renew it to keep your card up to date.</p>}
          <div className="mt-4">
            <a href="/api/membership/card?download=1" download className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-red-600 to-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95">
              <FaDownload aria-hidden /> Download card (PNG)
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
