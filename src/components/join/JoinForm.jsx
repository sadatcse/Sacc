'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  FaUser, FaEnvelope, FaPhoneAlt, FaIdCard, FaUniversity, FaUsers, FaSun, FaTshirt, FaTint, FaFacebookF,
  FaCamera, FaCreditCard, FaPaperPlane, FaCheckCircle, FaExclamationTriangle, FaLock, FaKey, FaExternalLinkAlt, FaSyncAlt, FaCopy,
} from 'react-icons/fa';
import { api, apiError } from '@/lib/api-client';
import { alertError, alertProblems } from '@/lib/alert';
import { cn } from '@/lib/utils';
import {
  BLOOD_GROUPS, GENDER_OPTIONS, MAX_SOFT_SKILLS, PHOTO_MAX_BYTES, PHOTO_TYPES, SHIFT_OPTIONS, SOFT_SKILLS, TSHIRT_SIZES, batchRange,
} from '@/config/membership';
import { kindOf } from '@/config/payment-methods';
import PayTo from '@/components/payments/PayTo';
import Modal from '@/components/ui/Modal';

const inputClass =
  'h-11 w-full rounded-lg border border-line/10 aria-[invalid=true]:border-red-500 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-red-500/30 bg-canvas/60 px-3 text-sm text-ink outline-none transition-colors placeholder:text-faint hover:border-orange-500/50 focus:border-orange-500 disabled:cursor-not-allowed disabled:opacity-50 [&>option]:bg-surface';

function Field({ label, icon: Icon, name, optional, children, className }) {
  return (
    <label htmlFor={name} className={cn('block', className)}>
      <span className="mb-1.5 flex items-center gap-2 text-sm font-medium text-ink-2">
        {Icon && <Icon className="text-xs text-orange-500" aria-hidden />}
        {label}
        {optional ? <span className="text-xs font-normal text-subtle">(optional)</span> : <span className="text-orange-500">*</span>}
      </span>
      {children}
    </label>
  );
}

function TextInput({ name, optional, ...props }) {
  return <input id={name} name={name} required={!optional} className={inputClass} {...props} />;
}

function SelectInput({ name, placeholder, options, optional, ...props }) {
  return (
    <select id={name} name={name} required={!optional} defaultValue="" className={inputClass} {...props}>
      <option value="" disabled={!optional}>{placeholder}</option>
      {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
    </select>
  );
}

// 241-0043-006 style while typing: digits only, dashes added after the 3rd and 7th digit
function formatIdInput(value) {
  const d = String(value).replace(/\D/g, '').slice(0, 10);
  return [d.slice(0, 3), d.slice(3, 7), d.slice(7)].filter(Boolean).join('-');
}

// Facebook link as typed → an address the browser can open
const facebookHref = (v) => {
  const t = v.trim();
  if (!t) return '';
  return /^https?:\/\//i.test(t) ? t : `https://${/\.\w{2,}/.test(t) ? t : `facebook.com/${t.replace(/^@/, '')}`}`;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[\d\s-]{8,20}$/;
const MIN_PASSWORD = 8;

// Every problem in the form at once: [{ field, label, message }] — same rules as the server
function findProblems(form, { password, confirmPassword, hasMethods, kind }) {
  const v = (name) => String(form.elements[name]?.value ?? '').trim();
  const problems = [];
  const add = (field, label, message) => problems.push({ field, label, message });

  if (!v('firstName')) add('firstName', 'First Name', 'Write your first name.');
  if (!v('lastName')) add('lastName', 'Last Name', 'Write your last name.');
  if (!v('personalEmail')) add('personalEmail', 'Email', 'Write your email address — you will sign in with it.');
  else if (!EMAIL_RE.test(v('personalEmail'))) add('personalEmail', 'Email', `“${v('personalEmail')}” is not a valid email. Example: name@gmail.com`);
  if (!v('phone')) add('phone', 'Phone', 'Write your WhatsApp phone number.');
  else if (!PHONE_RE.test(v('phone'))) add('phone', 'Phone', 'Use digits only, 8–20 long. Example: 01712345678');
  if (v('backupPhone') && !PHONE_RE.test(v('backupPhone'))) add('backupPhone', 'Backup Phone', 'Use digits only, 8–20 long — or leave it empty.');

  if (!v('studentId')) add('studentId', 'Student ID', 'Write your 10-digit Student ID. Example: 241-0043-006');
  else if (!/^\d{3}-\d{4}-\d{3}$/.test(v('studentId'))) add('studentId', 'Student ID', `Must have exactly 10 digits — you typed ${v('studentId').replace(/\D/g, '').length}. Example: 241-0043-006`);
  if (!v('department')) add('department', 'Department', 'Write your department.');
  if (!v('batch')) add('batch', 'Batch', 'Choose your batch from the list.');

  if (!password) add('password', 'Password', `Choose a password of at least ${MIN_PASSWORD} characters (or press “Generate password”).`);
  else if (password.length < MIN_PASSWORD) add('password', 'Password', `Too short — ${password.length} characters. Use at least ${MIN_PASSWORD}.`);
  if (password && !confirmPassword) add('confirmPassword', 'Confirm password', 'Type the same password again.');
  else if (password && password !== confirmPassword) add('confirmPassword', 'Confirm password', 'Does not match the password above.');

  if (hasMethods) {
    if (!v('paymentMethod')) add('paymentMethod', 'Payment method', 'Choose how you paid the membership fee (bKash, Nagad …).');
    else if (kind?.from?.required && !v('paymentFrom')) add('paymentFrom', kind.from.label, 'Write the number you sent the money from.');
  }
  return problems;
}

// Mark the fields that have a problem (red border) and clear the rest
function markInvalid(form, fields) {
  form.querySelectorAll('[aria-invalid="true"]').forEach((el) => el.removeAttribute('aria-invalid'));
  fields.forEach((name) => {
    const el = form.elements[name];
    if (el && !(el instanceof RadioNodeList)) el.setAttribute('aria-invalid', 'true');
  });
}

function focusField(form, name) {
  const el = form.elements[name];
  const target = el instanceof RadioNodeList ? el[0] : el;
  if (!target) return;
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  target.focus({ preventScroll: true });
}

// Strong random password (no look-alike characters 0/O, 1/l/I)
function makePassword(length = 12) {
  const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789', '@#$%&*!?'];
  const all = sets.join('');
  const pick = (chars) => chars[crypto.getRandomValues(new Uint32Array(1))[0] % chars.length];
  const chars = [...sets.map(pick), ...Array.from({ length: length - sets.length }, () => pick(all))];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

// Small modal: shows a generated password, copy / new one / use it
function PasswordGenerator({ open, onClose, onUse }) {
  // Remounted each time it opens (keyed by the caller), so a fresh password is made on open
  const [shown, setValue] = useState(() => (open ? makePassword() : ''));
  const [copied, setCopied] = useState(false);
  const regenerate = () => {
    setValue(makePassword());
    setCopied(false);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shown);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Generate a password"
      footer={
        <>
          <button type="button" onClick={onClose} className="rounded-lg border border-line/15 px-4 py-2 text-sm font-medium text-body hover:border-orange-500/60">Cancel</button>
          <button type="button" onClick={() => onUse(shown)} className="rounded-lg bg-gradient-to-r from-red-600 to-orange-500 px-4 py-2 text-sm font-semibold text-white hover:opacity-90">Use this password</button>
        </>
      }
    >
      <div className="flex items-center gap-2 rounded-lg border border-line/15 bg-canvas px-3 py-3">
        <code className="min-w-0 flex-1 select-all break-all font-mono text-lg text-ink">{shown}</code>
        <button type="button" onClick={copy} title="Copy" className="rounded-md p-2 text-muted hover:bg-line/10 hover:text-ink"><FaCopy aria-hidden /><span className="sr-only">Copy</span></button>
        <button type="button" onClick={regenerate} title="New password" className="rounded-md p-2 text-muted hover:bg-line/10 hover:text-ink"><FaSyncAlt aria-hidden /><span className="sr-only">New password</span></button>
      </div>
      <p className="mt-3 text-sm text-muted">{copied ? 'Copied! ' : ''}Save this password somewhere safe — you will sign in with it after your membership is approved.</p>
    </Modal>
  );
}

const EXPERIENCE_SAMPLE = `Example:
• Took part in the SACC Programming Contest 2026 (team "Byte Busters")
• Volunteered at the CSE Tech Fest — registration desk
• Built a small website with HTML, CSS and JavaScript for a class project
• Member of the university debate club`;

// Club membership application (/join). Submits multipart data to POST /api/membership → saved as a draft.
export default function JoinForm({ settings, methods = [] }) {
  const [payment, setPayment] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null);
  const [studentId, setStudentId] = useState('');
  const [facebook, setFacebook] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showGenerator, setShowGenerator] = useState(false);
  const [generated, setGenerated] = useState(false); // show the password in plain text after "Use this password"
  const [skills, setSkills] = useState([]);
  const [batches] = useState(() => batchRange());
  const closed = !settings.open;
  const toggleSkill = (skill) => setSkills((list) => (list.includes(skill) ? list.filter((s) => s !== skill) : list.length >= MAX_SOFT_SKILLS ? list : [...list, skill]));
  const method = methods.find((m) => m.key === payment);
  const kind = method && kindOf(method);

  const onPhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return setPhotoPreview('');
    if (!PHOTO_TYPES.includes(file.type)) {
      e.target.value = '';
      setPhotoPreview('');
      return alertError('Photo not accepted', `“${file.name}” is not a JPG, PNG or WebP image. Choose another photo — or leave it empty, the photo is optional.`);
    }
    if (file.size > PHOTO_MAX_BYTES) {
      e.target.value = '';
      setPhotoPreview('');
      return alertError('Photo too large', `“${file.name}” is ${(file.size / 1024 / 1024).toFixed(1)} MB. The photo must be 2 MB or smaller — or leave it empty, the photo is optional.`);
    }
    setPhotoPreview(URL.createObjectURL(file));
  };

  const submit = async (e) => {
    e.preventDefault();
    const el = e.currentTarget;
    const problems = findProblems(el, { password, confirmPassword, hasMethods: methods.length > 0, kind });
    markInvalid(el, problems.map((p) => p.field));
    if (problems.length) {
      alertProblems(
        problems.length === 1 ? '1 thing needs fixing' : `${problems.length} things need fixing`,
        problems,
        { intro: 'Your application was not submitted. Please fix these and press Submit again:', onClose: () => focusField(el, problems[0].field) }
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/membership', new FormData(el));
      setDone(res.data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const status = err?.response?.status;
      const message = apiError(err, status ? 'The server could not save your application. Please try again in a minute.' : 'Could not reach the server — check your internet connection and try again.');
      alertError(status === 409 ? 'Already registered' : status === 403 ? 'Registration closed' : 'Application not submitted', message);
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-emerald-500/30 bg-surface/80 p-10 text-center">
        <FaCheckCircle className="mx-auto text-5xl text-emerald-600 dark:text-emerald-400" aria-hidden />
        <h2 className="mt-5 text-2xl font-bold text-ink">Application submitted!</h2>
        <p className="mt-3 text-muted">{done.message}</p>
        <p className="mt-4 text-xs text-subtle">
          Reference: <span className="font-mono text-body">{done.data._id.slice(-8).toUpperCase()}</span> · Status: <span className="text-amber-600 dark:text-amber-400">Draft — awaiting review</span>
        </p>
        <Link href="/" className="mt-8 inline-flex rounded-lg border border-line/15 px-5 py-2.5 text-sm font-semibold text-ink-2 hover:border-orange-500">
          Back to home
        </Link>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={submit} onInput={(e) => e.target.removeAttribute?.('aria-invalid')} onChange={(e) => e.target.removeAttribute?.('aria-invalid')} className="mx-auto max-w-4xl rounded-2xl border border-line/10 bg-surface/70 p-6 shadow-2xl md:p-10" encType="multipart/form-data">
      <div
        className={cn(
          'mb-8 flex items-start gap-3 rounded-xl border px-4 py-3',
          closed ? 'border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-200' : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
        )}
      >
        {closed ? <FaExclamationTriangle className="mt-1 shrink-0" aria-hidden /> : <FaCheckCircle className="mt-1 shrink-0" aria-hidden />}
        <div>
          <p className="font-semibold">{closed ? 'Registration Closed' : 'Registration Open'}</p>
          {settings.notice && <p className="text-sm opacity-80">{settings.notice}</p>}
        </div>
      </div>

      <fieldset disabled={closed || submitting} className="space-y-8">
        <section>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-orange-600 dark:text-orange-400">Personal details</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="First Name" icon={FaUser} name="firstName"><TextInput name="firstName" placeholder="Enter your first name" autoComplete="given-name" /></Field>
            <Field label="Last Name" icon={FaUser} name="lastName"><TextInput name="lastName" placeholder="Enter your last name" autoComplete="family-name" /></Field>
            <Field label="Email (you will sign in with it)" icon={FaEnvelope} name="personalEmail"><TextInput name="personalEmail" type="email" placeholder="you@example.com" autoComplete="email" /></Field>
            <Field label="Phone (WhatsApp Number)" icon={FaPhoneAlt} name="phone"><TextInput name="phone" type="tel" placeholder="01XXXXXXXXX" autoComplete="tel" /></Field>
            <Field label="Backup Phone" icon={FaPhoneAlt} name="backupPhone" optional><TextInput name="backupPhone" type="tel" optional placeholder="Enter backup phone number" /></Field>
            <Field label="Gender" icon={FaUser} name="gender" optional><SelectInput name="gender" optional placeholder="Select gender" options={GENDER_OPTIONS} /></Field>
            <Field label="Blood Group" icon={FaTint} name="bloodGroup" optional><SelectInput name="bloodGroup" optional placeholder="Select blood group" options={BLOOD_GROUPS} /></Field>
            <Field label="T-Shirt Size" icon={FaTshirt} name="tshirtSize" optional><SelectInput name="tshirtSize" optional placeholder="Select size" options={TSHIRT_SIZES} /></Field>
            <Field label="Facebook Profile" icon={FaFacebookF} name="facebook" optional>
              <div className="flex gap-2">
                <TextInput name="facebook" optional value={facebook} onChange={(e) => setFacebook(e.target.value)} placeholder="facebook.com/yourprofile" />
                <a
                  href={facebookHref(facebook) || undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-disabled={!facebook.trim()}
                  title="Open the link to check it is your profile"
                  className={cn('inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-line/15 px-3 text-sm font-medium text-body hover:border-orange-500/60 hover:text-ink', !facebook.trim() && 'pointer-events-none opacity-50')}
                >
                  <FaExternalLinkAlt className="text-xs" aria-hidden /> Check
                </a>
              </div>
              <span className="mt-1 block text-xs text-subtle">Paste your profile link, then press Check to make sure it opens your profile.</span>
            </Field>
            <Field label="Semi-formal Picture of Yourself" icon={FaCamera} name="photo" optional>
              <div className="flex items-center gap-3">
                {photoPreview && (
                  // eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file
                  <img src={photoPreview} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover ring-1 ring-orange-500" />
                )}
                <input
                  id="photo"
                  name="photo"
                  type="file"
                  accept={PHOTO_TYPES.join(',')}
                  onChange={onPhoto}
                  className="block w-full text-sm text-muted file:mr-3 file:h-11 file:cursor-pointer file:rounded-lg file:border-0 file:bg-surface-2 file:px-4 file:text-sm file:font-semibold file:text-ink-2 hover:file:bg-line/10"
                />
              </div>
              <span className="mt-1 block text-xs text-subtle">JPG, PNG or WebP · max 2 MB</span>
            </Field>
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-orange-600 dark:text-orange-400">Academic details</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Student ID" icon={FaIdCard} name="studentId">
              <TextInput
                name="studentId"
                inputMode="numeric"
                value={studentId}
                onChange={(e) => setStudentId(formatIdInput(e.target.value))}
                pattern="\d{3}-\d{4}-\d{3}"
                title="10 digits, e.g. 241-0043-006"
                placeholder="e.g. 241-0043-006"
              />
              <span className="mt-1 block text-xs text-subtle">Type the 10 digits — the dashes are added for you.</span>
            </Field>
            <Field label="Department" icon={FaUniversity} name="department"><TextInput name="department" defaultValue="Computer Science & Engineering" /></Field>
            <Field label="Batch" icon={FaUsers} name="batch"><SelectInput name="batch" placeholder="Select your batch" options={batches.map((b) => ({ value: b, label: `Batch ${b}` }))} /></Field>
            <Field label="Shift" icon={FaSun} name="shift" optional><SelectInput name="shift" optional placeholder="Day or Evening" options={SHIFT_OPTIONS} /></Field>
          </div>
        </section>

        <section>
          <h2 className="mb-1 text-sm font-bold uppercase tracking-widest text-orange-600 dark:text-orange-400">Your member account</h2>
          <p className="mb-4 text-sm text-muted">
            Choose a password for the website. You can sign in and update your profile once your membership is approved — we will email you.
            Already have an account? Use the same email and that account’s password.
          </p>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Password" icon={FaLock} name="password">
              <TextInput name="password" type={generated ? 'text' : 'password'} minLength={8} autoComplete="new-password" placeholder="At least 8 characters" value={password} onChange={(e) => { setPassword(e.target.value); setGenerated(false); }} />
            </Field>
            {/* no `name`: the confirmation is checked here and never sent */}
            <Field label="Confirm password" icon={FaLock} name="confirmPassword">
              <input id="confirmPassword" required type={generated ? 'text' : 'password'} minLength={8} autoComplete="new-password" placeholder="Type it again" value={confirmPassword} onChange={(e) => { setConfirmPassword(e.target.value); setGenerated(false); }} className={inputClass} />
            </Field>
          </div>
          <button type="button" onClick={() => setShowGenerator(true)} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-line/15 px-3.5 py-2 text-sm font-medium text-body hover:border-orange-500/60 hover:text-ink">
            <FaKey className="text-orange-500" aria-hidden /> Generate password
          </button>
          <PasswordGenerator
            key={showGenerator ? 'open' : 'closed'}
            open={showGenerator}
            onClose={() => setShowGenerator(false)}
            onUse={(value) => {
              setPassword(value);
              setConfirmPassword(value);
              setGenerated(true);
              setShowGenerator(false);
            }}
          />
        </section>

        <section>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-orange-600 dark:text-orange-400">Membership fee</h2>
          {!methods.length ? (
            <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200">
              <FaExclamationTriangle className="mr-2 inline" aria-hidden />
              Online payment details aren&apos;t published yet — please contact the club before applying.
            </p>
          ) : (
            <>
              <p className="mb-3 text-sm text-body">
                Amount: <span className="font-bold text-orange-600 dark:text-orange-400">{settings.fee} BDT</span>
                {settings.reference && <span className="ml-2 text-xs text-muted">· Reference: {settings.reference}</span>}
              </p>
              {/* Pick a method: one tile per method switched on for joining fees */}
              <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {methods.map((m) => (
                  <label
                    key={m.key}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line/10 bg-canvas/60 px-3 py-3 text-sm font-medium text-body transition-colors hover:border-orange-500/50 has-[:checked]:border-orange-500 has-[:checked]:bg-orange-500/10 has-[:checked]:text-ink"
                  >
                    <input type="radio" name="paymentMethod" value={m.key} required checked={payment === m.key} onChange={() => setPayment(m.key)} className="h-4 w-4 accent-orange-500" />
                    {m.label}
                  </label>
                ))}
              </div>

              {method && (
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <PayTo method={method} amount={`${settings.fee} BDT`} reference={settings.reference} className="sm:col-span-2" />
                  {kind.from && (
                    <Field label={kind.from.label} icon={FaPhoneAlt} name="paymentFrom" optional={!kind.from.required}>
                      <TextInput key={`from-${method.key}`} name="paymentFrom" optional={!kind.from.required} type={method.kind === 'mobile' ? 'tel' : 'text'} placeholder={kind.from.placeholder} />
                    </Field>
                  )}
                  {kind.ref && (
                    <Field label={kind.ref.label} icon={FaCreditCard} name="transactionId" optional>
                      <TextInput key={`ref-${method.key}`} name="transactionId" optional placeholder={kind.ref.placeholder} className={cn(inputClass, 'font-mono uppercase')} />
                    </Field>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        <section>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-widest text-orange-600 dark:text-orange-400">
              Soft skills <span className="ml-1 text-xs font-normal normal-case tracking-normal text-subtle">(optional)</span>
            </h2>
            <p className={cn('text-sm font-medium', skills.length >= MAX_SOFT_SKILLS ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted')}>
              Pick your best {MAX_SOFT_SKILLS} · {skills.length}/{MAX_SOFT_SKILLS} selected
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {SOFT_SKILLS.map((skill) => {
              const checked = skills.includes(skill);
              const full = !checked && skills.length >= MAX_SOFT_SKILLS;
              return (
                <label key={skill} className={cn('flex items-center gap-2.5 rounded-lg border border-line/10 bg-canvas/60 px-3 py-2.5 text-sm text-body transition-colors has-[:checked]:border-orange-500 has-[:checked]:bg-orange-500/10 has-[:checked]:text-orange-800 dark:has-[:checked]:text-white', full ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:border-orange-500/50')}>
                  <input type="checkbox" name="softSkills" value={skill} checked={checked} disabled={full} onChange={() => toggleSkill(skill)} className="h-4 w-4 accent-orange-500" />
                  {skill}
                </label>
              );
            })}
          </div>
        </section>

        <Field label="Experience" name="experience" optional>
          <textarea id="experience" name="experience" rows={6} maxLength={3000} placeholder={EXPERIENCE_SAMPLE} className={cn(inputClass, 'h-auto py-3')} />
        </Field>

        <div className="text-center">
          <button
            type="submit"
            className="inline-flex h-12 items-center gap-2 rounded-lg bg-gradient-to-r from-red-600 to-orange-500 px-8 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FaPaperPlane aria-hidden /> {submitting ? 'Submitting…' : 'Submit Application'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
