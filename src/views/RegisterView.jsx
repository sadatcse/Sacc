'use client';
import { useState } from 'react';
import Link from 'next/link';
import { FaChalkboardTeacher, FaCheckCircle, FaUserGraduate, FaUserPlus } from 'react-icons/fa';
import { useSearchParams } from 'next/navigation';
import useAuth from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import AuthCard, { AuthButton, AuthError, AuthInput } from '@/components/auth/AuthCard';

const CURRENT_YEAR = new Date().getFullYear();

// 1910043101 → 191-0043-101 while typing (other text is left as typed)
function formatIdInput(value) {
  if (!/^[\d\s-]*$/.test(value)) return value;
  const d = value.replace(/\D/g, '').slice(0, 10);
  return [d.slice(0, 3), d.slice(3, 7), d.slice(7)].filter(Boolean).join('-');
}

function AuthSelect({ label, name, options, placeholder = 'Choose…', required, ...props }) {
  return (
    <label htmlFor={name} className="block">
      <span className="mb-1.5 block text-sm font-medium text-body">
        {label}
        {required && <span className="ml-0.5 text-orange-500" aria-hidden>*</span>}
      </span>
      <select
        id={name}
        name={name}
        required={required}
        className="h-11 w-full rounded-lg border border-line/10 bg-canvas/60 px-3 text-sm text-ink outline-none transition-colors hover:border-orange-500/50 focus:border-orange-500 [&>option]:bg-surface"
        {...props}
      >
        <option value="" disabled>{placeholder}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

// Alumni and faculty sign up here; current students get their login through the Join Us form.
// Every new account waits for an admin to approve it before it can sign in.
const TYPES = [
  {
    key: 'alumni',
    label: 'Alumni',
    icon: FaUserGraduate,
    phoneRequired: true,
    fields: [
      { name: 'studentId', label: 'Student ID', placeholder: '191-0043-101', required: true, inputMode: 'numeric', format: 'studentId' },
      { name: 'department', label: 'Department', placeholder: 'Computer Science & Engineering', required: true },
      { name: 'degree', label: 'Degree', placeholder: 'B.Sc. in CSE', required: true },
      { name: 'batch', label: 'Batch', placeholder: '19', required: true },
      { name: 'shift', label: 'Shift', required: true, options: [{ value: 'day', label: 'Day' }, { value: 'evening', label: 'Evening' }] },
      { name: 'graduationYear', label: 'Graduation year', placeholder: '2023', required: true, type: 'number', min: 1990, max: CURRENT_YEAR + 1 },
    ],
  },
  {
    key: 'faculty',
    label: 'Faculty',
    icon: FaChalkboardTeacher,
    fields: [
      { name: 'designation', label: 'Designation', placeholder: 'Lecturer', required: true },
      { name: 'department', label: 'Department', placeholder: 'Computer Science & Engineering', required: true },
    ],
  },
];

const EMPTY = { name: '', email: '', phone: '', password: '', confirm: '', studentId: '', batch: '', department: 'Computer Science & Engineering', designation: '', degree: '', shift: '', graduationYear: '' };

export default function RegisterView() {
  const { register } = useAuth();
  const params = useSearchParams();
  const from = params?.get('from') || '';
  // ?type=faculty opens the faculty form (default: alumni)
  const [type, setType] = useState(params?.get('type') === 'faculty' ? 'faculty' : 'alumni');
  const [values, setValues] = useState(EMPTY);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null); // { email, message } once the account is created
  const set = (key, format) => (e) => setValues((v) => ({ ...v, [key]: format === 'studentId' ? formatIdInput(e.target.value) : e.target.value }));
  const { fields, phoneRequired } = TYPES.find((t) => t.key === type);
  const loginHref = from ? `/login?from=${encodeURIComponent(from)}` : '/login';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (values.password !== values.confirm) {
      setError('The passwords do not match.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await register({
        type,
        name: values.name,
        email: values.email,
        phone: values.phone,
        password: values.password,
        profile: Object.fromEntries(fields.map((f) => [f.name, values[f.name]])),
      });
      setDone({ email: res.email, message: res.message });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <AuthCard title="Waiting for approval" subtitle="Your account has been created.">
        <div className="space-y-4 text-center">
          <FaCheckCircle className="mx-auto text-5xl text-green-500" aria-hidden />
          <p className="text-sm leading-relaxed text-body">{done.message}</p>
          <p className="rounded-lg border border-line/10 bg-canvas/60 px-3 py-2 text-sm text-muted">
            We will write to <span className="font-semibold text-ink">{done.email}</span>
          </p>
          <Link href="/" className="inline-block text-sm font-semibold text-orange-600 hover:text-orange-700 dark:text-orange-400 dark:hover:text-orange-300">
            Back to the website
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="For alumni and faculty members. An admin approves every new account."
      footer={
        <>
          Already have an account?{' '}
          <Link href={loginHref} className="font-semibold text-orange-600 dark:text-orange-400 hover:text-orange-700 dark:hover:text-orange-300">Sign in</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-lg border border-line/10 bg-canvas/60 p-1" role="radiogroup" aria-label="I am">
          {TYPES.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={type === key}
              onClick={() => setType(key)}
              className={cn(
                'flex h-10 items-center justify-center gap-2 rounded-md text-sm font-semibold transition-colors',
                type === key ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white' : 'text-muted hover:text-ink'
              )}
            >
              <Icon aria-hidden /> {label}
            </button>
          ))}
        </div>

        <AuthError>{error}</AuthError>
        <AuthInput star label="Full name" name="name" autoComplete="name" value={values.name} onChange={set('name')} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <AuthInput star label="Email" name="email" type="email" autoComplete="email" value={values.email} onChange={set('email')} required />
          <AuthInput star label={phoneRequired ? 'Mobile number' : 'Phone (optional)'} name="phone" type="tel" autoComplete="tel" placeholder="01XXXXXXXXX" value={values.phone} onChange={set('phone')} required={phoneRequired} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map(({ name, label, required, options, format, ...input }) =>
            options ? (
              <AuthSelect key={name} label={label} name={name} options={options} value={values[name]} onChange={set(name)} required={required} />
            ) : (
              <AuthInput
                star
                key={name}
                label={required ? label : `${label} (optional)`}
                name={name}
                value={values[name]}
                onChange={set(name, format)}
                required={required}
                {...input}
              />
            )
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <AuthInput star label="Password" name="password" type="password" autoComplete="new-password" minLength={8} value={values.password} onChange={set('password')} required />
          <AuthInput star label="Confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} value={values.confirm} onChange={set('confirm')} required />
        </div>
        <p className="text-xs text-subtle">At least 8 characters. You can sign in once an admin approves your account — we’ll email you.</p>
        <AuthButton disabled={submitting}>{submitting ? 'Creating account…' : 'Create account'}</AuthButton>
      </form>

      <Link
        href="/join"
        className="mt-5 flex items-center gap-3 rounded-lg border border-orange-500/30 bg-orange-500/5 px-4 py-3 text-sm text-body transition-colors hover:border-orange-500/60"
      >
        <FaUserPlus className="shrink-0 text-orange-500" aria-hidden />
        <span>
          <span className="font-semibold text-ink">Current student?</span> Apply on the Join Us form — your member login is created with it.
        </span>
      </Link>
    </AuthCard>
  );
}
