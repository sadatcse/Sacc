'use client';
import { useEffect, useState } from 'react';
import { apiSecure, apiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { formatStudentId } from '@/lib/student-id';
import { BLOOD_GROUPS, GENDER_OPTIONS, MAX_SOFT_SKILLS, SHIFT_OPTIONS, SOFT_SKILLS, TSHIRT_SIZES } from '@/config/membership';
import EntityForm, { setPath } from '@/components/forms/EntityForm';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Alert from '@/components/ui/Alert';
import Skeleton from '@/components/ui/Skeleton';

const choose = (label, list) => [{ value: '', label }, ...list.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))];

const EXPERIENCE_SAMPLE = `Example:
• Took part in the SACC Programming Contest 2026 (team "Byte Busters")
• Volunteered at the CSE Tech Fest — registration desk
• Built a small website with HTML, CSS and JavaScript for a class project`;

const fieldsFor = (batches) => [
  { type: 'heading', label: 'Personal details' },
  { name: 'firstName', label: 'First Name', required: true },
  { name: 'lastName', label: 'Last Name', required: true },
  { name: 'phone', label: 'Phone (WhatsApp Number)', type: 'tel', required: true, placeholder: '01XXXXXXXXX' },
  { name: 'backupPhone', label: 'Backup Phone (optional)', type: 'tel', placeholder: 'Enter backup phone number' },
  { name: 'gender', label: 'Gender', type: 'select', options: choose('Select gender', GENDER_OPTIONS) },
  { name: 'bloodGroup', label: 'Blood Group', type: 'select', options: choose('Select blood group', BLOOD_GROUPS) },
  { name: 'tshirtSize', label: 'T-Shirt Size', type: 'select', options: choose('Select size', TSHIRT_SIZES) },
  { name: 'facebook', label: 'Facebook Profile (optional)', placeholder: 'facebook.com/yourprofile' },
  { type: 'heading', label: 'Academic details' },
  { name: 'department', label: 'Department', required: true },
  { name: 'batch', label: 'Batch', type: 'select', required: true, options: choose('Select your batch', batches.map((b) => ({ value: b, label: `Batch ${b}` }))) },
  { name: 'shift', label: 'Shift', type: 'select', options: choose('Day or Evening', SHIFT_OPTIONS) },
];

// Account → Profile, for approved members: the details they gave on the Join form, editable.
// Saves to PUT /api/membership/me. Renders nothing for users without an approved membership.
export default function MembershipDetailsForm({ onSaved }) {
  const [values, setValues] = useState(null);
  const [missing, setMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  useEffect(() => {
    let active = true;
    apiSecure
      .get('/membership/me')
      .then((res) => active && setValues(res.data.data))
      .catch(() => active && setMissing(true));
    return () => {
      active = false;
    };
  }, []);

  if (missing) return null;
  if (!values) return <Skeleton className="h-96 rounded-xl" />;

  const skills = values.softSkills || [];
  const toggleSkill = (skill) =>
    setValues((v) => ({ ...v, softSkills: skills.includes(skill) ? skills.filter((s) => s !== skill) : skills.length >= MAX_SOFT_SKILLS ? skills : [...skills, skill] }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus({ type: '', message: '' });
    try {
      const res = await apiSecure.put('/membership/me', values);
      setValues(res.data.data);
      setStatus({ type: 'success', message: res.data.message });
      onSaved?.(res.data.data);
    } catch (err) {
      setStatus({ type: 'error', message: apiError(err, 'Could not save your membership details.') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save}>
      <Card title="Membership details">
        <p className="mb-4 text-sm text-muted">The details you gave on the Join form. Keep them up to date — the club uses them for events, T-shirts and contacting you.</p>
        <dl className="mb-5 grid gap-3 rounded-lg border border-line/10 bg-canvas/60 p-3 text-sm sm:grid-cols-3">
          <div><dt className="text-xs text-subtle">Member ID</dt><dd className="font-mono font-semibold text-orange-600 dark:text-orange-400">{values.memberId || '—'}</dd></div>
          <div><dt className="text-xs text-subtle">Student ID</dt><dd className="font-mono text-ink">{formatStudentId(values.studentId) || '—'}</dd></div>
          <div className="min-w-0"><dt className="text-xs text-subtle">Email (sign-in)</dt><dd className="truncate text-ink" title={values.personalEmail}>{values.personalEmail}</dd></div>
          <p className="text-xs text-subtle sm:col-span-3">Ask an admin if your Student ID or email needs to change.</p>
        </dl>

        <EntityForm fields={fieldsFor(values.batches || [])} values={values} onChange={(n, v) => setValues((s) => setPath(s, n, v))} disabled={saving} />

        <div className="mb-3 mt-6 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink-2">Soft skills <span className="text-xs font-normal text-subtle">(optional)</span></h3>
          <p className={cn('text-sm font-medium', skills.length >= MAX_SOFT_SKILLS ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted')}>
            Pick your best {MAX_SOFT_SKILLS} · {skills.length}/{MAX_SOFT_SKILLS} selected
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {SOFT_SKILLS.map((skill) => {
            const checked = skills.includes(skill);
            const full = !checked && skills.length >= MAX_SOFT_SKILLS;
            return (
              <label key={skill} className={cn('flex items-center gap-2 rounded-lg border border-line/10 bg-canvas/60 px-3 py-2 text-sm text-body has-[:checked]:border-orange-500 has-[:checked]:bg-orange-500/10', full ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:border-orange-500/50')}>
                <input type="checkbox" checked={checked} disabled={full || saving} onChange={() => toggleSkill(skill)} className="h-4 w-4 accent-orange-500" />
                {skill}
              </label>
            );
          })}
        </div>

        <label htmlFor="experience" className="mb-1.5 mt-6 block text-sm font-semibold text-ink-2">Experience <span className="text-xs font-normal text-subtle">(optional)</span></label>
        <textarea
          id="experience"
          rows={5}
          maxLength={3000}
          value={values.experience || ''}
          onChange={(e) => setValues((v) => ({ ...v, experience: e.target.value }))}
          placeholder={EXPERIENCE_SAMPLE}
          disabled={saving}
          className="w-full rounded-lg border border-line/15 bg-canvas px-3 py-2 text-sm text-ink outline-none placeholder:text-faint focus:border-orange-500"
        />

        <Alert type={status.type || 'info'} className="mt-4">{status.message}</Alert>
        <div className="mt-4 flex justify-end">
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save membership details'}</Button>
        </div>
      </Card>
    </form>
  );
}
