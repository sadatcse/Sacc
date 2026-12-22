'use client';
import { useState } from 'react';
import { FaLock } from 'react-icons/fa';
import useAuth from '@/hooks/useAuth';
import { apiSecure, apiError } from '@/lib/api-client';
import { LINK_FIELDS, PROFILE_CONFIG, formField } from '@/config/profiles';
import EntityForm, { setPath } from '@/components/forms/EntityForm';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Alert from '@/components/ui/Alert';
import MembershipDetailsForm from '@/components/account/MembershipDetailsForm';

// Edited in "Membership details" for approved members (kept in step with their membership there)
const MEMBERSHIP_OWNED = ['studentId', 'department', 'batch', 'shift'];

// Form fields for a role, built from src/config/profiles.js
function profileFields(role, { member = false } = {}) {
  return (PROFILE_CONFIG[role]?.fields || []).filter((f) => !(member && MEMBERSHIP_OWNED.includes(f.name))).flatMap((f) => {
    if (f.type === 'heading') return [{ type: 'heading', label: f.label }];
    if (f.type === 'links') {
      return [
        { type: 'heading', label: f.label },
        ...LINK_FIELDS.map((l) => ({
          name: `profile.links.${l.name}`,
          label: l.label,
          type: l.name === 'email' ? 'email' : 'url',
          placeholder: l.name === 'email' ? 'you@example.com' : 'https://…',
        })),
      ];
    }
    return [formField(`profile.${f.name}`, f)];
  });
}

const ACCOUNT_FIELDS = [
  { name: 'name', label: 'Full name', type: 'text', required: true },
  { name: 'phone', label: 'Phone', type: 'text', placeholder: '+8801…' },
];

// The signed-in user's own account + role profile. Saves to PUT /api/profile.
export default function ProfileForm() {
  const { user, profile, setUser, setProfile } = useAuth();
  const [values, setValues] = useState(() => ({ name: user?.name || '', phone: user?.phone || '', profile: profile || {} }));
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  if (!user) return null;
  // Approved club member: name, phone, ID, department, batch and shift live in "Membership details"
  const member = user.role === 'student' && Boolean(profile?.memberId);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus({ type: '', message: '' });
    try {
      const { name, phone, ...rest } = values;
      const res = await apiSecure.put('/profile', member ? rest : { name, phone, ...rest });
      setUser(res.data.data.user);
      setProfile(res.data.data.profile);
      setStatus({ type: 'success', message: res.data.message });
    } catch (err) {
      setStatus({ type: 'error', message: apiError(err, 'Could not save your profile.') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {member && (
        <MembershipDetailsForm
          onSaved={(m) => {
            const name = `${m.firstName} ${m.lastName}`;
            setUser({ ...user, name, phone: m.phone });
            setValues((v) => ({ ...v, name, phone: m.phone, profile: { ...v.profile, department: m.department, batch: m.batch, shift: m.shift } }));
          }}
        />
      )}
      <form onSubmit={save} className="space-y-6">
        <Card title="Account">
          {(profile?.memberId || profile?.alumniId) && (
            <div className="mb-4 inline-flex flex-col rounded-lg border border-orange-500/30 bg-orange-500/5 px-4 py-2">
              <span className="text-[11px] font-bold uppercase tracking-widest text-subtle">{profile.memberId ? 'Member ID' : 'Alumni ID'}</span>
              <span className="font-mono text-lg font-semibold text-orange-600 dark:text-orange-400">{profile.memberId || profile.alumniId}</span>
            </div>
          )}
          {member ? (
            <p className="text-sm text-body">Name: <span className="font-semibold text-ink">{user.name}</span> — change your name and phone in <b>Membership details</b> above.</p>
          ) : (
            <EntityForm fields={ACCOUNT_FIELDS} values={values} onChange={(n, v) => setValues((s) => setPath(s, n, v))} disabled={saving} />
          )}
          <p className="mt-3 text-xs text-subtle">Signed in as <span className="font-medium text-body">{user.email}</span>. Ask an admin if you need to change your email.</p>
        </Card>

        <Card title="Profile details">
          {user.role === 'alumni' && (
            <Alert type={profile?.hideProfile ? 'warning' : profile?.approved ? 'success' : 'info'} className="mb-4">
              {profile?.hideProfile ? (
                'Your profile is hidden from the website because you ticked “Hide my profile” (under Privacy below). Untick it and save to be listed again.'
              ) : profile?.approved ? (
                <>
                  Your profile is listed in the public Alumni directory —{' '}
                  <a href={`/alumni/${profile.slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold underline">view your page</a>.
                  <span className="mt-1 block">
                    <FaLock className="mr-1 inline text-xs" aria-hidden />
                    Only verified club members (signed in) can see your full profile. Visitors only see your directory card (name, job, batch and social links).
                  </span>
                </>
              ) : (
                'Your profile will appear in the Alumni directory once an admin approves it. Only verified club members (signed in) can see your full profile.'
              )}
            </Alert>
          )}
          <EntityForm fields={profileFields(user.role, { member })} values={values} onChange={(n, v) => setValues((s) => setPath(s, n, v))} disabled={saving} />
        </Card>

        <Alert type={status.type || 'info'}>{status.message}</Alert>
        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</Button>
        </div>
      </form>
    </div>
  );
}
