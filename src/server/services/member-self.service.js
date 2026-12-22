// Account → Profile → "Membership details": an approved member reads and edits the details they gave on the
// Join form (stored on their approved MembershipApplication). Name and phone are copied to the login account,
// department / batch / shift to the student profile, so every page shows the same values.
// Student ID, login email, Member ID and payment details stay read-only (admins change them in Dashboard → Membership).
import connectDB from '@/lib/db';
import MembershipApplication from '@/models/MembershipApplication';
import User from '@/models/User';
import StudentProfile from '@/models/StudentProfile';
import { HttpError } from '@/server/http';
import { str, toPlain } from '@/server/validate';
import { BLOOD_GROUPS, GENDER_OPTIONS, MAX_SOFT_SKILLS, SHIFT_OPTIONS, SOFT_SKILLS, TSHIRT_SIZES, batchRange } from '@/config/membership';

const PHONE_RE = /^\+?[\d\s-]{8,20}$/;
const FIELDS = 'memberId firstName lastName personalEmail phone backupPhone studentId department batch shift gender bloodGroup tshirtSize facebook softSkills experience joinedAt expiresAt reviewedAt';

async function ownApplication(userId) {
  await connectDB();
  const app = await MembershipApplication.findOne({ user: userId, status: 'approved' }).select(FIELDS);
  if (!app) throw new HttpError(404, 'You do not have an approved club membership yet.');
  return app;
}

const view = (app) => ({ ...toPlain(app.toObject()), batches: [...new Set([app.batch, ...batchRange()].filter(Boolean))] });

export async function getOwnMembership(userId) {
  return view(await ownApplication(userId));
}

export async function updateOwnMembership(userId, input = {}) {
  const app = await ownApplication(userId);
  const get = (key, max) => str(input[key], max);
  const data = {
    firstName: get('firstName', 60),
    lastName: get('lastName', 60),
    phone: get('phone', 30),
    backupPhone: get('backupPhone', 30),
    department: get('department', 120),
    batch: get('batch', 40),
    shift: get('shift', 10),
    gender: get('gender', 10),
    bloodGroup: get('bloodGroup', 5),
    tshirtSize: get('tshirtSize', 5),
    facebook: get('facebook', 300),
    experience: get('experience', 3000),
    softSkills: [...new Set((Array.isArray(input.softSkills) ? input.softSkills : []).map((s) => str(s, 40)).filter((s) => SOFT_SKILLS.includes(s)))],
  };

  const missing = [['firstName', 'First name'], ['lastName', 'Last name'], ['phone', 'Phone'], ['department', 'Department'], ['batch', 'Batch']]
    .filter(([key]) => !data[key]).map(([, label]) => label);
  if (missing.length) throw new HttpError(400, `Please fill in: ${missing.join(', ')}.`);
  if (!PHONE_RE.test(data.phone)) throw new HttpError(400, 'Enter a valid phone number, e.g. 01712345678.');
  if (data.backupPhone && !PHONE_RE.test(data.backupPhone)) throw new HttpError(400, 'Enter a valid backup phone number — or leave it empty.');
  // Their current batch stays allowed even after it leaves the Join form's rolling list
  if (data.batch !== app.batch && !batchRange().includes(data.batch)) throw new HttpError(400, 'Choose your batch from the list.');
  if (data.shift && !SHIFT_OPTIONS.some((s) => s.value === data.shift)) throw new HttpError(400, 'Shift must be Day or Evening.');
  if (data.gender && !GENDER_OPTIONS.some((g) => g.value === data.gender)) throw new HttpError(400, 'Choose your gender.');
  if (data.bloodGroup && !BLOOD_GROUPS.includes(data.bloodGroup)) throw new HttpError(400, 'Choose a blood group.');
  if (data.tshirtSize && !TSHIRT_SIZES.includes(data.tshirtSize)) throw new HttpError(400, 'Choose a T-shirt size.');
  if (data.softSkills.length > MAX_SOFT_SKILLS) throw new HttpError(400, `Pick at most ${MAX_SOFT_SKILLS} soft skills.`);
  if (data.facebook && !/^https?:\/\//i.test(data.facebook) && /\.\w{2,}/.test(data.facebook)) data.facebook = `https://${data.facebook}`;

  app.set(data);
  await app.save();
  await Promise.all([
    User.updateOne({ _id: userId }, { $set: { name: `${data.firstName} ${data.lastName}`, phone: data.phone } }),
    StudentProfile.updateOne({ user: userId }, { $set: { department: data.department, batch: data.batch, shift: data.shift } }, { upsert: true }),
  ]);
  return view(app);
}
