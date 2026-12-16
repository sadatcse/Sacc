// Club membership applications from /join. Public submissions are saved as 'draft';
// admins approve / reject them in Dashboard → Membership.
import MembershipApplication from '@/models/MembershipApplication';
import User, { MIN_PASSWORD_LENGTH } from '@/models/User';
import StudentProfile from '@/models/StudentProfile';
import { activateUser, createUser } from '@/server/services/user.service';
import {
  APPLICATION_STATUSES, BLOOD_GROUPS, GENDER_OPTIONS, MAX_SOFT_SKILLS, PHOTO_MAX_BYTES, SHIFT_OPTIONS, SOFT_SKILLS, TSHIRT_SIZES, batchRange,
} from '@/config/membership';
import { getPaymentMethods, getSetting } from '@/server/services/settings.service';
import { kindOf, methodsFor } from '@/config/payment-methods';
import { ensureMembershipPayment, removeMembershipPayment } from '@/server/services/payment.service';
import { addYears, membershipPeriod } from '@/lib/membership';
import { MEMBERSHIP_TERM_YEARS } from '@/config/membership';
import { assignMissingIds, cleanIdInput } from '@/server/services/club-id.service';
import { HttpError } from '@/server/http';
import { assertId, notFound, str, toPlain } from '@/server/validate';
import { escapeRegex } from '@/lib/utils';
import { formatStudentId, studentIdSearch } from '@/lib/student-id';
import { transferStatus } from '@/server/services/member-transfer.service';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[\d\s-]{8,20}$/;
const STUDENT_ID_RE = /^\d{3}-\d{4}-\d{3}$/;
const STATUS_VALUES = APPLICATION_STATUSES.map((s) => s.value);

// Detects the real image type from the first bytes (ignores the browser-sent type)
function sniffImage(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.readUInt32BE(0) === 0x89504e47) return 'image/png';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

// The Join form photo is optional → undefined when none was chosen
async function readPhoto(file) {
  if (!file || typeof file === 'string' || !file.size) return undefined;
  if (file.size > PHOTO_MAX_BYTES) throw new HttpError(400, 'The photo must be 2 MB or smaller.');
  const data = Buffer.from(await file.arrayBuffer());
  const contentType = sniffImage(data);
  if (!contentType) throw new HttpError(400, 'The photo must be a JPG, PNG or WebP image.');
  return { data, contentType, size: data.length };
}

function cleanApplication(form, settings, methods) {
  const get = (key, max = 200) => str(form.get(key), max);
  const data = {
    firstName: get('firstName', 60),
    lastName: get('lastName', 60),
    personalEmail: get('personalEmail', 160).toLowerCase(),
    phone: get('phone', 30),
    backupPhone: get('backupPhone', 30),
    studentId: get('studentId', 40),
    department: get('department', 120),
    batch: get('batch', 40),
    shift: get('shift', 10),
    gender: get('gender', 10),
    tshirtSize: get('tshirtSize', 5),
    bloodGroup: get('bloodGroup', 5),
    facebook: get('facebook', 300),
    paymentMethod: get('paymentMethod', 20),
    paymentFrom: get('paymentFrom', 60),
    transactionId: get('transactionId', 60),
    softSkills: form.getAll('softSkills').map((s) => str(s, 40)).filter((s) => SOFT_SKILLS.includes(s)),
    experience: get('experience', 3000),
    amount: settings.fee,
  };

  // Required: name, email, phone, student ID, department, batch, payment method and the number paid from.
  // Optional: gender, blood group, T-shirt size, shift, Facebook, photo, transaction ID, soft skills, experience.
  const missing = [
    ['firstName', 'First name'], ['lastName', 'Last name'], ['personalEmail', 'Email'], ['phone', 'Phone'],
    ['studentId', 'Student ID'], ['department', 'Department'], ['batch', 'Batch'], ['paymentMethod', 'Payment method'],
  ].filter(([key]) => !data[key]).map(([, label]) => label);
  // Payment methods switched on for joining fees in Dashboard → Payment Methods
  const method = methodsFor(methods, 'membership').find((m) => m.key === data.paymentMethod);
  if (method && kindOf(method).from?.required && !data.paymentFrom) missing.push(kindOf(method).from.label);
  if (missing.length) throw new HttpError(400, `Please fill in: ${missing.join(', ')}.`);

  if (!EMAIL_RE.test(data.personalEmail)) throw new HttpError(400, 'Enter a valid email address.');
  if (!PHONE_RE.test(data.phone)) throw new HttpError(400, 'Enter a valid phone number.');
  if (data.backupPhone && !PHONE_RE.test(data.backupPhone)) throw new HttpError(400, 'Enter a valid backup phone number.');
  data.studentId = formatStudentId(data.studentId);
  if (!STUDENT_ID_RE.test(data.studentId)) throw new HttpError(400, 'Student ID must have 10 digits, e.g. 241-0043-006.');
  if (!batchRange().includes(data.batch)) throw new HttpError(400, 'Choose your batch from the list.');
  if (data.shift && !SHIFT_OPTIONS.some((s) => s.value === data.shift)) throw new HttpError(400, 'Shift must be Day or Evening.');
  if (data.gender && !GENDER_OPTIONS.some((g) => g.value === data.gender)) throw new HttpError(400, 'Choose your gender.');
  if (data.tshirtSize && !TSHIRT_SIZES.includes(data.tshirtSize)) throw new HttpError(400, 'Choose a T-shirt size.');
  if (data.bloodGroup && !BLOOD_GROUPS.includes(data.bloodGroup)) throw new HttpError(400, 'Choose a blood group.');
  if (!method) throw new HttpError(400, 'Choose one of the payment methods shown on the form.');
  // Facebook: any link or profile address is accepted; one without http(s) gets https:// so it opens
  if (data.facebook && !/^https?:\/\//i.test(data.facebook) && /\.\w{2,}/.test(data.facebook)) data.facebook = `https://${data.facebook}`;
  data.softSkills = [...new Set(data.softSkills)].slice(0, MAX_SOFT_SKILLS);
  return data;
}

// The member's login. A new applicant chooses a password on the Join form and gets a 'pending' student
// account that becomes active when the membership is approved. Someone who already has an active
// account links the application to it by entering that account's password instead.
async function memberAccount(data, password) {
  const existing = await User.findOne({ email: data.personalEmail }).select('+password');
  if (existing?.status === 'active') {
    if (!(await existing.checkPassword(password))) {
      throw new HttpError(409, 'An account with this email already exists — enter that account’s password, or use another email.');
    }
    return { user: existing, accountCreated: false };
  }
  if (password.length < MIN_PASSWORD_LENGTH) throw new HttpError(400, `Choose a password of at least ${MIN_PASSWORD_LENGTH} characters.`);
  if (existing) {
    // Only a pending member account whose earlier applications were all rejected can be reused
    const open = existing.role === 'student' && existing.status === 'pending'
      ? await MembershipApplication.exists({ user: existing._id, status: { $in: ['draft', 'approved'] } })
      : true;
    if (open) {
      throw new HttpError(409, existing.status === 'pending'
        ? 'An account with this email is already waiting for approval.'
        : 'The account with this email is suspended. Please contact the club.');
    }
    Object.assign(existing, { name: `${data.firstName} ${data.lastName}`, phone: data.phone, password });
    await existing.save();
    await StudentProfile.updateOne({ user: existing._id }, { $set: { studentId: data.studentId, department: data.department, batch: data.batch, shift: data.shift, personalEmail: data.personalEmail } }, { upsert: true });
    return { user: existing, accountCreated: true };
  }
  const user = await createUser(
    { name: `${data.firstName} ${data.lastName}`, email: data.personalEmail, phone: data.phone, password, role: 'student', status: 'pending' },
    { profile: { studentId: data.studentId, department: data.department, batch: data.batch, shift: data.shift, personalEmail: data.personalEmail } }
  );
  return { user, accountCreated: true, isNew: true };
}

// Public: one application per student ID while it is draft or approved
export async function submitApplication(form, { ip } = {}) {
  const settings = await getSetting('membership');
  if (!settings.open) throw new HttpError(403, 'Registration is closed right now.');
  const data = cleanApplication(form, settings, await getPaymentMethods());
  const existing = await MembershipApplication.findOne({ studentId: data.studentId, status: { $in: ['draft', 'approved'] } }).select('status');
  if (existing) {
    throw new HttpError(409, existing.status === 'approved'
      ? 'This student ID is already a club member.'
      : 'We already have an application for this student ID — it is waiting for review.');
  }
  const photo = await readPhoto(form.get('photo'));
  const account = await memberAccount(data, String(form.get('password') || ''));
  let application;
  try {
    application = await MembershipApplication.create({ ...data, ...(photo && { photo }), ip, status: 'draft', user: account.user._id, accountCreated: account.accountCreated });
  } catch (error) {
    if (account.isNew) await Promise.all([User.deleteOne({ _id: account.user._id }), StudentProfile.deleteOne({ user: account.user._id })]);
    throw error;
  }
  const { photo: _photo, ...saved } = application.toObject();
  return toPlain(saved);
}

// ---------- admin ----------

export async function listApplications({ status, search } = {}) {
  const filter = {};
  if (STATUS_VALUES.includes(status)) filter.status = status;
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ firstName: re }, { lastName: re }, { studentId: re }, { memberId: re }, ...studentIdSearch(search), { personalEmail: re }, { phone: re }, { transactionId: re }, { batch: re }];
  }
  await assignMissingIds('member'); // approved members from before Member IDs existed
  const rows = await MembershipApplication.find(filter).sort({ createdAt: -1 }).limit(2000).populate('reviewedBy', 'name').lean();
  // Already in Executives / Alumni (member details → Add to Executives / Convert to Alumni)
  const moved = await transferStatus(rows.filter((r) => r.status === 'approved'));
  return toPlain(rows.map((r) => ({ ...withPeriod(r), transfer: moved[String(r._id)] || { executive: '', alumni: '' } })));
}

export async function getPhoto(id) {
  assertId(id, 'application');
  const row = await MembershipApplication.findById(id).select('+photo.data photo.contentType').lean();
  if (!row?.photo?.data) throw notFound('Photo');
  return { data: Buffer.from(row.photo.data.buffer ?? row.photo.data), contentType: row.photo.contentType || 'image/jpeg' };
}

// Admin: replace the application photo (Dashboard → Membership → details → Change photo). Big phone photos are
// shrunk to 1000 px JPEG when the server can run sharp; otherwise the 2 MB limit applies. → { _id, photo, updatedAt }
export async function setPhoto(id, file) {
  assertId(id, 'application');
  if (!file || typeof file === 'string' || !file.size) throw new HttpError(400, 'Choose a photo to upload.');
  if (file.size > 10 * 1024 * 1024) throw new HttpError(400, 'The photo must be 10 MB or smaller.');
  let data = Buffer.from(await file.arrayBuffer());
  let contentType = sniffImage(data);
  if (!contentType) throw new HttpError(400, 'The photo must be a JPG, PNG or WebP image.');
  try {
    const { default: sharp } = await import('sharp');
    data = await sharp(data).rotate().resize(1000, 1000, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
    contentType = 'image/jpeg';
  } catch {
    if (data.length > PHOTO_MAX_BYTES) throw new HttpError(400, 'The photo must be 2 MB or smaller.');
  }
  const row = await MembershipApplication.findByIdAndUpdate(
    id,
    { $set: { photo: { data, contentType, size: data.length } } },
    { returnDocument: 'after' }
  ).select('photo.contentType photo.size updatedAt').lean();
  if (!row) throw notFound('Application');
  return toPlain(row);
}

// Approved applications get their membership period filled in (older ones have no stored dates)
function withPeriod(app) {
  const period = membershipPeriod(app);
  return period ? { ...app, joinedAt: period.joinedAt, expiresAt: period.expiresAt, expired: period.expired } : app;
}

function parseDate(value, label) {
  const d = new Date(`${str(value, 10)}T00:00:00`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value)) || Number.isNaN(d.getTime())) throw new HttpError(400, `${label} must be a date.`);
  return d;
}

// Body: { status?, adminNote?, gender?, joinedAt?, expiresAt?, memberId? } (dates as YYYY-MM-DD; memberId '' → a new one is given)
export async function reviewApplication(id, input = {}, { userId } = {}) {
  assertId(id, 'application');
  const $set = {};
  const $unset = {};
  if ('status' in input) {
    if (!STATUS_VALUES.includes(input.status)) throw new HttpError(400, 'Invalid status.');
    $set.status = input.status;
    if (input.status === 'draft') Object.assign($unset, { reviewedBy: 1, reviewedAt: 1 });
    else Object.assign($set, { reviewedBy: userId, reviewedAt: new Date() });
  }
  if ('adminNote' in input) $set.adminNote = str(input.adminNote, 1000);
  // Admins can set / correct the gender (older applications don't have one)
  if ('gender' in input) {
    if (!['male', 'female', ''].includes(input.gender)) throw new HttpError(400, 'Invalid gender.');
    $set.gender = input.gender;
  }
  // Admins can correct the membership period
  if (input.joinedAt) $set.joinedAt = parseDate(input.joinedAt, 'Join date');
  if (input.expiresAt) $set.expiresAt = parseDate(input.expiresAt, 'Valid until');
  if ($set.joinedAt && $set.expiresAt && $set.expiresAt <= $set.joinedAt) throw new HttpError(400, '“Valid until” must be after the join date.');
  if ('memberId' in input) {
    const idUpdate = await cleanIdInput('member', input.memberId, id);
    Object.assign($set, idUpdate.$set);
    Object.assign($unset, idUpdate.$unset);
  }
  const before = await MembershipApplication.findById(id).select('status joinedAt expiresAt').lean();
  if (!before) throw notFound('Application');
  // 'Moved to Alumni' is set only by Convert to Alumni, and that membership has ended for good
  if ($set.status && (before.status === 'alumni' || $set.status === 'alumni') && $set.status !== before.status) {
    throw new HttpError(409, before.status === 'alumni' ? 'This person was moved to Alumni — their membership cannot be changed.' : 'Use “Convert to Alumni” to move a member to Alumni.');
  }
  // First approval starts the membership: one year from today
  if ($set.status === 'approved' && !before.joinedAt && !$set.joinedAt) $set.joinedAt = new Date();
  if ($set.status === 'approved' && !before.expiresAt && !$set.expiresAt) $set.expiresAt = addYears($set.joinedAt || before.joinedAt, MEMBERSHIP_TERM_YEARS);
  let row = await MembershipApplication.findByIdAndUpdate(id, { $set, ...(Object.keys($unset).length && { $unset }) }, { returnDocument: 'after', runValidators: true })
    .populate('reviewedBy', 'name')
    .lean();
  if (!row) throw notFound('Application');
  // Approved members always have a Member ID (given now if this approval is the first, or the admin cleared it)
  if (row.status === 'approved' && !row.memberId) {
    await assignMissingIds('member');
    row = await MembershipApplication.findById(id).populate('reviewedBy', 'name').lean();
  }
  // The member's login follows the decision: approved → active; un-approved → back to pending
  // (only for an account this application created — never for someone's existing account)
  if (row.user && row.status !== before.status) {
    if (row.status === 'approved') await activateUser(row.user);
    else if (before.status === 'approved' && row.accountCreated) await User.updateOne({ _id: row.user, status: 'active' }, { $set: { status: 'pending' } });
  }
  // The joining-fee record (Dashboard → Payments) follows the approval
  if (row.status === 'approved') await ensureMembershipPayment(row);
  else if (before.status === 'approved') await removeMembershipPayment(row._id);
  return { row: toPlain(withPeriod(row)), previousStatus: before.status };
}

export async function deleteApplication(id) {
  assertId(id, 'application');
  const row = await MembershipApplication.findByIdAndDelete(id);
  if (!row) throw notFound('Application');
  await removeMembershipPayment(row._id);
  // A login created by this application that was never approved goes with it
  if (row.accountCreated && row.user) {
    const removed = await User.findOneAndDelete({ _id: row.user, status: 'pending', role: 'student' });
    if (removed) await StudentProfile.deleteOne({ user: removed._id });
  }
}

export async function countApplications() {
  const rows = await MembershipApplication.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
  return Object.fromEntries(STATUS_VALUES.map((s) => [s, rows.find((r) => r._id === s)?.count || 0]));
}
