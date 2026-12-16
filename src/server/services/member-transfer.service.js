// Dashboard → Membership → member details: "Add to Executives" and "Convert to Alumni".
// Both copy the member's details (and photo) from their approved application. Nothing else changes:
// certificates issued to their student ID and their executive committee history stay as they are.
import connectDB from '@/lib/db';
import MembershipApplication from '@/models/MembershipApplication';
import Executive from '@/models/Executive';
import AlumniProfile from '@/models/AlumniProfile';
import User from '@/models/User';
import { storeImage } from '@/server/services/upload.service';
import { convertAccount, findExistingEntry, upsertEntry } from '@/server/services/alumni-request.service';
import { ensureAlumniSlug } from '@/server/services/alumni.service';
import { assignMissingIds } from '@/server/services/club-id.service';
import { HttpError } from '@/server/http';
import { assertId, makeSlug, notFound } from '@/server/validate';

async function approvedApplication(id) {
  assertId(id, 'application');
  await connectDB();
  const app = await MembershipApplication.findById(id).select('+photo.data').lean();
  if (!app) throw notFound('Application');
  if (app.status === 'alumni') throw new HttpError(409, `${fullName(app)} was already moved to Alumni.`);
  if (app.status !== 'approved') throw new HttpError(400, 'Approve the membership first.');
  return app;
}

const fullName = (app) => `${app.firstName} ${app.lastName}`.trim();

// The application photo saved as a normal picture (URL) in the given upload folder; '' when there is none or it fails
async function savePhoto(app, folder) {
  if (!app.photo?.data) return '';
  try {
    const { url } = await storeImage(Buffer.from(app.photo.data.buffer ?? app.photo.data), { folder });
    return url;
  } catch (error) {
    console.error(`Could not copy the membership photo to ${folder}:`, error?.message || error);
    return '';
  }
}

// The member's executive record (same login or student ID), or null
function findExecutive(app) {
  return Executive.findOne({ $or: [...(app.user ? [{ user: app.user }] : []), { studentId: app.studentId }] }).select('name slug').lean();
}

async function uniqueSlug(name, studentId) {
  const base = makeSlug(name);
  if (!(await Executive.exists({ slug: base }))) return base;
  const withId = makeSlug(`${name} ${String(studentId).replace(/\D/g, '').slice(-4)}`);
  if (!(await Executive.exists({ slug: withId }))) return withId;
  return `${base}-${Date.now().toString(36)}`;
}

// Creates a student person in Dashboard → Executives from the application → { slug, name }
// (committee positions are added there as usual)
export async function addMemberToExecutives(id) {
  const app = await approvedApplication(id);
  const existing = await findExecutive(app);
  if (existing) throw new HttpError(409, `${existing.name} is already in Executives (/executives/${existing.slug}).`);
  const name = fullName(app);
  const person = await Executive.create({
    kind: 'student',
    name,
    slug: await uniqueSlug(name, app.studentId),
    studentId: app.studentId,
    batch: app.batch,
    department: app.department,
    shift: app.shift,
    phone: app.phone,
    personalEmail: app.personalEmail,
    photo: await savePhoto(app, 'executives'),
    links: app.facebook ? { facebook: app.facebook } : {},
    ...(app.user && { user: app.user }),
  });
  return { slug: person.slug, name: person.name };
}

// Creates (or links) the member's alumni entry from the application. A linked student login becomes an
// alumni login, like Executives → Convert to Alumni. The person stops being a club member: the application is
// marked 'alumni' (kept for payment records), so they leave Club Members, member counts and the member card.
// → { slug, name, linkedAccount, email, status }
export async function convertMemberToAlumni(id) {
  const app = await approvedApplication(id);
  const details = { studentId: app.studentId, department: app.department, batch: app.batch, shift: app.shift };
  // The member's login: linked to the application, or (older applications) a student login with the same email
  const user = app.user
    ? await User.findById(app.user).select('role').lean()
    : await User.findOne({ email: app.personalEmail, role: 'student' }).select('role').lean();
  const linkedAccount = Boolean(user && ['student', 'alumni'].includes(user.role));

  const existing = await findExistingEntry({ userId: linkedAccount ? user._id : undefined, studentId: app.studentId });
  if (existing?.approved && (!linkedAccount || user.role === 'alumni')) throw new HttpError(409, `${fullName(app)} is already in Alumni.`);

  let entry;
  if (linkedAccount) ({ entry } = await convertAccount(user._id, details));
  else entry = await upsertEntry(existing, { name: fullName(app), ...details, approved: true });
  // Fill what the alumni entry is still missing from the application (never overwrites)
  const fill = {};
  if (!entry.photo) fill.photo = await savePhoto(app, 'alumni');
  if (!entry.phone && app.phone) fill.phone = app.phone;
  if (!entry.links?.facebook && app.facebook) fill['links.facebook'] = app.facebook;
  if (Object.keys(fill).length) await AlumniProfile.updateOne({ _id: entry._id }, { $set: fill });

  const slug = await ensureAlumniSlug(entry._id);
  await assignMissingIds('alumni');
  await MembershipApplication.updateOne({ _id: app._id }, { $set: { status: 'alumni', movedToAlumniAt: new Date() } });
  const login = linkedAccount ? await User.findById(user._id).select('email').lean() : null;
  return { slug, name: entry.name, linkedAccount, email: login?.email || app.personalEmail, status: 'alumni' };
}

// For the Membership list: which applications are already in Executives / Alumni
// → { [applicationId]: { executive: slug | '', alumni: slug | '' } }
export async function transferStatus(apps) {
  const ids = apps.map((a) => a.studentId).filter(Boolean);
  const users = apps.map((a) => a.user).filter(Boolean);
  if (!ids.length && !users.length) return {};
  const or = [{ studentId: { $in: ids } }, ...(users.length ? [{ user: { $in: users } }] : [])];
  const [execs, alumni] = await Promise.all([
    Executive.find({ $or: or }).select('studentId user slug').lean(),
    AlumniProfile.find({ $or: or }).select('studentId user slug').lean(),
  ]);
  const match = (rows, a) => rows.find((r) => (a.studentId && r.studentId === a.studentId) || (a.user && r.user && String(r.user) === String(a.user)));
  return Object.fromEntries(apps.map((a) => [String(a._id), { executive: match(execs, a)?.slug || '', alumni: match(alumni, a)?.slug || '' }]));
}
