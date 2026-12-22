'use client';
import { useEffect, useMemo, useState } from 'react';
import { FaUsers, FaMale, FaFemale, FaPhoneAlt, FaWhatsapp, FaEnvelope, FaFacebookF, FaLock, FaSearch, FaTint } from 'react-icons/fa';
import { api, apiSecure, apiError } from '@/lib/api-client';
import { cn, formatDate, formatPhone } from '@/lib/utils';
import { SHIFT_OPTIONS } from '@/config/membership';
import { methodLabel } from '@/config/payment-methods';
import ExportButtons from '@/components/dashboard/ExportButtons';
import StatCard, { StatGrid } from '@/components/dashboard/StatCard';
import Alert from '@/components/ui/Alert';
import Skeleton from '@/components/ui/Skeleton';
import Modal from '@/components/ui/Modal';
import { formatStudentId, studentIdMatches } from '@/lib/student-id';

const SHIFT = { day: 'Day', evening: 'Evening' };
const GENDERS = [
  { value: '', label: 'All' },
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];
const SHIFT_LABELS = Object.fromEntries(SHIFT_OPTIONS.map((s) => [s.value, s.label]));
const STATES = [
  { value: '', label: 'Active & expired' },
  { value: 'active', label: 'Active' },
  { value: 'expired', label: 'Expired' },
];

// Full member details for the admin download (from the approved applications)
const exportColumns = (methods) => [
  ['Member ID', (a) => a.memberId || ''], ['Name', (a) => `${a.firstName} ${a.lastName}`], ['Student ID', (a) => formatStudentId(a.studentId)], ['Department', (a) => a.department], ['Batch', (a) => a.batch],
  ['Shift', (a) => SHIFT_LABELS[a.shift]], ['Gender', (a) => a.gender], ['Phone (WhatsApp)', (a) => a.phone], ['Backup phone', (a) => a.backupPhone],
  ['Email', (a) => a.personalEmail], ['Blood group', (a) => a.bloodGroup], ['T-shirt', (a) => a.tshirtSize], ['Facebook', (a) => a.facebook],
  ['Joined', (a) => formatDate(a.joinedAt)], ['Valid until', (a) => formatDate(a.expiresAt)], ['Membership', (a) => (a.expired ? 'Expired' : 'Active')],
  ['Joining payment', (a) => methodLabel(methods, a.paymentMethod)], ['Transaction ID', (a) => a.transactionId], ['Joining fee (BDT)', (a) => Number(a.amount) || 0],
  ['Soft skills', (a) => (a.softSkills || []).join('; ')],
];

async function loadMemberDetails() {
  const [res, methods] = await Promise.all([
    apiSecure.get('/membership?status=approved'),
    api.get('/settings/payments').then((r) => r.data.data.methods).catch(() => []),
  ]);
  const rows = (res.data.data || []).sort((a, b) => b.batch.localeCompare(a.batch, undefined, { numeric: true }) || a.firstName.localeCompare(b.firstName));
  return { columns: exportColumns(methods), rows };
}

const tel = (phone) => phone.replace(/[^\d+]/g, '');
const whatsapp = (phone) => phone.replace(/\D/g, '').replace(/^0(?=1)/, '880');

function Avatar({ member, size = 'h-12 w-12 text-base' }) {
  if (member.photo) {
    // eslint-disable-next-line @next/next/no-img-element -- member-supplied photo URL
    return <img src={member.photo} alt="" className={cn('shrink-0 rounded-full object-cover', size)} />;
  }
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-semibold text-white',
        size,
        member.gender === 'female' ? 'bg-gradient-to-br from-pink-500 to-rose-500' : 'bg-gradient-to-br from-red-600 to-orange-500'
      )}
    >
      {member.name.charAt(0)}
    </span>
  );
}

const chip = 'inline-flex h-8 items-center gap-1.5 rounded-md border border-line/10 px-2.5 text-xs font-medium text-body transition-colors hover:border-primary-500 hover:text-ink';
const stop = (e) => e.stopPropagation(); // contact links inside a clickable card

function ContactLinks({ m, backup = false }) {
  if (m.contactHidden) {
    return <p className="flex items-center gap-1.5 text-xs text-subtle"><FaLock aria-hidden className="text-[10px]" /> Contact details are private</p>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {m.phone && (
        <>
          <a href={`tel:${tel(m.phone)}`} onClick={stop} className={chip}><FaPhoneAlt aria-hidden className="text-[10px]" /> {formatPhone(m.phone)}</a>
          <a href={`https://wa.me/${whatsapp(m.phone)}`} onClick={stop} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${m.name}`} title="WhatsApp" className={chip}><FaWhatsapp aria-hidden /></a>
        </>
      )}
      {backup && m.backupPhone && <a href={`tel:${tel(m.backupPhone)}`} onClick={stop} className={chip} title="Backup phone"><FaPhoneAlt aria-hidden className="text-[10px]" /> {formatPhone(m.backupPhone)}</a>}
      {m.email && <a href={`mailto:${m.email}`} onClick={stop} aria-label={`Email ${m.name}`} title={m.email} className={chip}><FaEnvelope aria-hidden />{backup && <span className="max-w-[14rem] truncate">{m.email}</span>}</a>}
      {m.facebook && <a href={m.facebook} onClick={stop} target="_blank" rel="noopener noreferrer" aria-label={`${m.name} on Facebook`} title="Facebook" className={chip}><FaFacebookF aria-hidden />{backup && 'Facebook'}</a>}
    </div>
  );
}

function Badges({ m }) {
  return (
    <div className="flex flex-wrap gap-1.5 text-[11px]">
      {m.gender && (
        <span className={cn('rounded-full px-2 py-0.5 font-medium', m.gender === 'female' ? 'bg-pink-500/10 text-pink-700 dark:text-pink-300' : 'bg-blue-500/10 text-blue-700 dark:text-blue-300')}>
          {m.gender === 'female' ? 'Female' : 'Male'}
        </span>
      )}
      {m.expiresAt && (
        <span className={cn('rounded-full px-2 py-0.5 font-medium', m.expired ? 'bg-red-500/10 text-red-700 dark:text-red-300' : 'bg-green-500/10 text-green-700 dark:text-green-300')}>
          {m.expired ? 'Expired' : 'Valid until'} {formatDate(m.expiresAt)}
        </span>
      )}
      {m.bloodGroup && (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 font-medium text-red-700 dark:text-red-300">
          <FaTint aria-hidden className="text-[9px]" /> {m.bloodGroup}
        </span>
      )}
    </div>
  );
}

function MemberCard({ m, onOpen }) {
  return (
    <li
      role="button"
      tabIndex={0}
      onClick={() => onOpen(m)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen(m))}
      aria-label={`View ${m.name}'s profile`}
      className="flex cursor-pointer flex-col rounded-xl border border-line/10 bg-surface p-4 transition-colors hover:border-orange-500/60 focus-visible:border-orange-500 focus-visible:outline-none"
    >
      <div className="flex items-start gap-3">
        <Avatar member={m} />
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">{m.name}</p>
          <p className="text-xs text-muted">
            {m.batch}
            {m.shift && ` · ${SHIFT[m.shift]}`}
            {m.studentId && ` · ID ${formatStudentId(m.studentId)}`}
          </p>
          <p className="truncate text-xs text-subtle">{m.department}</p>
          {m.memberId && <p className="mt-0.5 font-mono text-[11px] font-semibold text-orange-600 dark:text-orange-400">{m.memberId}</p>}
        </div>
      </div>
      <div className="mt-2"><Badges m={m} /></div>
      <div className="mt-auto pt-3"><ContactLinks m={m} /></div>
    </li>
  );
}

function Section({ title, children }) {
  return (
    <section>
      <h4 className="mb-2 text-xs font-bold uppercase tracking-widest text-orange-600 dark:text-orange-400">{title}</h4>
      {children}
    </section>
  );
}

// Popup with the member's full profile (click a card). Contact rules are the server's — hidden details never arrive.
function MemberPopup({ m, onClose }) {
  const rows = [
    ['Member ID', m.memberId],
    ['Student ID', m.studentId && formatStudentId(m.studentId)],
    ['Batch', m.batch],
    ['Shift', SHIFT[m.shift]],
    ['Department', m.department],
    ['Member since', m.memberSince && formatDate(m.memberSince)],
  ].filter(([, v]) => v);
  return (
    <Modal open onClose={onClose} size="lg" title="Member profile">
      <div className="space-y-6">
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <Avatar member={m} size="h-24 w-24 text-3xl" />
          <div className="min-w-0">
            <p className="text-xl font-bold text-ink">{m.name}</p>
            {m.memberId && <p className="font-mono text-sm font-semibold text-orange-600 dark:text-orange-400">{m.memberId}</p>}
            <div className="mt-2 flex justify-center sm:justify-start"><Badges m={m} /></div>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 rounded-lg border border-line/10 bg-canvas/60 p-3 text-sm sm:grid-cols-3">
          {rows.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-subtle">{label}</dt>
              <dd className="break-words font-medium text-ink">{value}</dd>
            </div>
          ))}
        </dl>

        <Section title="Contact"><ContactLinks m={m} backup /></Section>
        {m.softSkills?.length > 0 && (
          <Section title="Soft skills">
            <div className="flex flex-wrap gap-1.5">
              {m.softSkills.map((s) => <span key={s} className="rounded-full bg-orange-500/10 px-3 py-1 text-xs font-medium text-orange-700 dark:text-orange-300">{s}</span>)}
            </div>
          </Section>
        )}
        {m.skills?.length > 0 && (
          <Section title="Skills">
            <div className="flex flex-wrap gap-1.5">
              {m.skills.map((s) => <span key={s} className="rounded-full border border-line/15 px-3 py-1 text-xs text-body">{s}</span>)}
            </div>
          </Section>
        )}
        {m.bio && <Section title="About"><p className="whitespace-pre-line text-sm leading-relaxed text-body">{m.bio}</p></Section>}
        {m.experience && <Section title="Experience"><p className="whitespace-pre-line text-sm leading-relaxed text-body">{m.experience}</p></Section>}
      </div>
    </Modal>
  );
}

// Current club members with batch / gender filters. The server decides which contact details are sent.
// site: the public /members page — no download buttons, membership-state or batch filters there (dashboard keeps them)
export default function MembersDirectory({ site = false }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [batch, setBatch] = useState('');
  const [gender, setGender] = useState('');
  const [search, setSearch] = useState('');
  const [state, setState] = useState('');
  const [open, setOpen] = useState(null); // member shown in the profile popup

  useEffect(() => {
    let active = true;
    apiSecure
      .get('/members')
      .then((res) => active && setData(res.data.data))
      .catch((err) => active && setError(apiError(err, 'Could not load the member list.')));
    return () => {
      active = false;
    };
  }, []);

  const shown = useMemo(() => {
    if (!data) return [];
    const q = search.toLowerCase();
    return data.members.filter(
      (m) =>
        (!batch || m.batch === batch) &&
        (!gender || m.gender === gender) &&
        (!state || Boolean(m.expired) === (state === 'expired')) &&
        (!q || studentIdMatches(m.studentId, q) || [m.name, m.studentId, m.memberId, m.department, m.batch].some((f) => f?.toLowerCase().includes(q)))
    );
  }, [data, batch, gender, search, state]);

  if (error) return <Alert type="info">{error}</Alert>;

  const s = data?.stats || {};
  return (
    <>
      <StatGrid>
        <StatCard label="Club members" value={s.total} icon={FaUsers} loading={!data} />
        <StatCard label="Male" value={s.male} icon={FaMale} tone="gray" loading={!data} />
        <StatCard label="Female" value={s.female} icon={FaFemale} tone="red" loading={!data} />
        <StatCard label="Batches" value={data?.batches.length} icon={FaUsers} tone="amber" loading={!data} />
      </StatGrid>

      {data?.viewer.admin && !site && (
        <div className="mb-4 flex justify-end">
          <ExportButtons filename="club-members" title="Club members" load={loadMemberDetails} disabled={!data.members.length} />
        </div>
      )}

      {data && !data.viewer.seesAll && (
        <p className="mb-4 flex items-center gap-2 text-xs text-subtle">
          <FaLock aria-hidden /> For privacy, female members’ phone numbers and contact details are only visible to female members and admins.
        </p>
      )}

      <div className="mb-4 flex flex-col gap-3 rounded-xl border border-line/10 bg-surface p-3 md:flex-row md:items-center">
        <label className="relative flex-1">
          <FaSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-faint" aria-hidden />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID, department…"
            className="h-10 w-full rounded-lg border border-line/15 bg-canvas pl-8 pr-3 text-sm text-ink placeholder-faint focus:border-primary-500 focus:outline-none"
          />
        </label>
        {!site && (
          <select value={batch} onChange={(e) => setBatch(e.target.value)} aria-label="Batch" className="h-10 rounded-lg border border-line/15 bg-canvas px-3 text-sm text-ink focus:border-primary-500 focus:outline-none">
            <option value="">All batches</option>
            {data?.batches.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        )}
        {data?.viewer.admin && !site && (
          <select value={state} onChange={(e) => setState(e.target.value)} aria-label="Membership" className="h-10 rounded-lg border border-line/15 bg-canvas px-3 text-sm text-ink focus:border-primary-500 focus:outline-none">
            {STATES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        )}
        <div className="flex rounded-lg border border-line/15 p-0.5" role="radiogroup" aria-label="Gender">
          {GENDERS.map((g) => (
            <button
              key={g.value}
              type="button"
              role="radio"
              aria-checked={gender === g.value}
              onClick={() => setGender(g.value)}
              className={cn('h-9 flex-1 rounded-md px-4 text-sm font-medium transition-colors md:flex-none', gender === g.value ? 'bg-primary-600 text-white' : 'text-muted hover:text-ink')}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {!data ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-36 rounded-xl" />)}</ul>
      ) : shown.length ? (
        <>
          <p className="mb-3 text-xs text-subtle">{shown.length} member{shown.length === 1 ? '' : 's'}</p>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{shown.map((m) => <MemberCard key={m._id} m={m} onOpen={setOpen} />)}</ul>
        </>
      ) : (
        <p className="rounded-xl border border-dashed border-line/15 py-12 text-center text-sm text-subtle">No members match these filters.</p>
      )}
      {open && <MemberPopup m={open} onClose={() => setOpen(null)} />}
    </>
  );
}
