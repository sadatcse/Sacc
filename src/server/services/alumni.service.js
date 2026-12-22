// Alumni directory entries (AlumniProfile). Entries can belong to an alumni login or be added by an admin.
// Public: /alumni (directory) and /alumni/<slug> (profile page) — approved entries only.
import connectDB from '@/lib/db';
import AlumniProfile from '@/models/AlumniProfile';
import User from '@/models/User'; // also registers the model for populate('user')
import { HttpError } from '@/server/http';
import { assignMissingIds, cleanIdInput } from '@/server/services/club-id.service';
import { assertId, clean, links as cleanLinks, notFound, str, toPlain } from '@/server/validate';
import { escapeRegex } from '@/lib/utils';
import { studentIdSearch } from '@/lib/student-id';

// Fields an admin may set (alumni edit their own via src/config/profiles.js)
const FIELDS = {
  name: 'text', photo: 'image', studentId: 'text', department: 'text', degree: 'text', batch: 'text', shift: 'shift',
  graduationYear: 'number', jobTitle: 'text', company: 'text', industry: 'text', location: 'text', country: 'text',
  bio: 'longtext', quote: 'longtext', skills: 'list', achievements: 'lines', experience: 'experience', education: 'education',
  links: 'links', openToMentor: 'boolean', showEmail: 'boolean', phone: 'text', showPhone: 'boolean', hideProfile: 'boolean', featured: 'text', approved: 'boolean', spotlight: 'boolean',
};

// Shape used by <AlumniDirectory /> on /alumni
// Contact details the alumnus chose to share with members (never shown to signed-out visitors)
function sharedContact(a) {
  return { email: a.showEmail ? cleanLinks(a.links).email : '', phone: a.showPhone ? a.phone || '' : '' };
}

// Social links without the email (shown everywhere); invalid / placeholder links are dropped
function socialLinks(a) {
  const { email: _email, ...rest } = cleanLinks(a.links || {});
  return Object.fromEntries(Object.entries(rest).filter(([, v]) => v));
}

function toDirectoryEntry(a, { withContact = false } = {}) {
  const contact = sharedContact(a);
  return {
    id: String(a._id),
    slug: a.slug,
    name: a.name,
    photo: a.photo || '',
    batch: a.batch || '',
    shift: a.shift || '',
    role: a.jobTitle || '',
    company: a.company || '',
    location: [a.location, a.country].filter(Boolean).join(', '),
    openToMentor: Boolean(a.openToMentor),
    spotlight: Boolean(a.spotlight),
    quote: a.quote || '',
    links: socialLinks(a),
    hasContact: Boolean(contact.email || contact.phone),
    ...(withContact && { contact }),
    ...(a.featured && { featured: a.featured }),
  };
}

// Public profile — private fields (user link, approval flag, student ID, hidden email) removed
function toPublicProfile(a) {
  const { user, approved, hideProfile, spotlight: _spotlight, alumniId: _alumniId, showEmail, showPhone, phone, studentId, links = {}, ...rest } = a;
  const contact = sharedContact(a);
  return toPlain({ ...rest, links: { ...socialLinks(a), email: contact.email }, phone: contact.phone });
}

// Gives entries without a slug one (the model hook runs on save, not on findOneAndUpdate)
export async function ensureAlumniSlug(id) {
  const doc = await AlumniProfile.findById(id);
  if (doc && !doc.slug) await doc.save();
  return doc?.slug;
}

// Shown on the website: approved by an admin and not hidden by the alumnus
const PUBLIC = { approved: true, hideProfile: { $ne: true } };

// withContact: include shared email / phone (pass true only for signed-in visitors)
export async function getApprovedAlumni({ withContact = false } = {}) {
  await connectDB();
  const rows = await AlumniProfile.find(PUBLIC).sort({ name: 1 }).lean();
  return rows.map((a) => toDirectoryEntry(a, { withContact }));
}

export async function getAlumniBySlug(slug) {
  await connectDB();
  const row = await AlumniProfile.findOne({ ...PUBLIC, slug: str(slug, 160).toLowerCase() }).lean();
  return row ? toPublicProfile(row) : null;
}

// Same batch first, then same company — for "More alumni" on the (members-only) profile page
export async function getRelatedAlumni(profile, limit = 4) {
  await connectDB();
  const or = [profile.batch && { batch: profile.batch }, profile.company && { company: profile.company }].filter(Boolean);
  if (!or.length) return [];
  const rows = await AlumniProfile.find({ ...PUBLIC, _id: { $ne: profile._id }, $or: or }).limit(20).lean();
  const score = (a) => (a.batch === profile.batch ? 2 : 0) + (a.company === profile.company ? 1 : 0);
  return rows.sort((a, b) => score(b) - score(a)).slice(0, limit).map((a) => toDirectoryEntry(a, { withContact: true }));
}

// ---------- admin ----------

// Up to 6 featured alumni for the /alumni slideshow (most recently featured first)
export async function getFeaturedAlumni(limit = 6) {
  await connectDB();
  const rows = await AlumniProfile.find({ ...PUBLIC, spotlight: true }).sort({ updatedAt: -1 }).limit(limit).lean();
  return rows.map((a) => toDirectoryEntry(a));
}

export async function listAlumni({ approved, search } = {}) {
  const filter = {};
  if (approved === 'yes') filter.approved = true;
  if (approved === 'no') filter.approved = false;
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: re }, { company: re }, { jobTitle: re }, { batch: re }, { studentId: re }, { alumniId: re }, ...studentIdSearch(search)];
  }
  await assignMissingIds('alumni'); // approved alumni from before Alumni IDs existed
  const rows = await AlumniProfile.find(filter).sort({ approved: 1, name: 1 }).populate('user', 'email status').lean();
  return toPlain(rows);
}

export async function createAlumni(input) {
  const data = clean(input, FIELDS);
  if (!data.name) throw new HttpError(400, 'Name is required.');
  const idUpdate = 'alumniId' in input ? await cleanIdInput('alumni', input.alumniId) : {};
  const row = await AlumniProfile.create({ approved: true, ...data, ...idUpdate.$set });
  await assignMissingIds('alumni');
  return toPlain(await AlumniProfile.findById(row._id).lean());
}

export async function updateAlumni(id, input) {
  assertId(id, 'alumni');
  const data = clean(input, FIELDS);
  if (data.name === '') throw new HttpError(400, 'Name cannot be empty.');
  // Alumni ID typed by an admin ('' → a new one is given while the entry is approved)
  const idUpdate = 'alumniId' in input ? await cleanIdInput('alumni', input.alumniId, id) : {};
  let row = await AlumniProfile.findByIdAndUpdate(id, { $set: { ...data, ...idUpdate.$set, ...(data.approved === true && { rejectReason: '' }) }, ...(idUpdate.$unset && { $unset: idUpdate.$unset }) }, { returnDocument: 'after', runValidators: true })
    .populate('user', 'email status')
    .lean();
  if (!row) throw notFound('Alumni entry');
  if (row.approved && !row.alumniId) {
    await assignMissingIds('alumni');
    row = await AlumniProfile.findById(id).populate('user', 'email status').lean();
  }
  if (!row.slug) row.slug = await ensureAlumniSlug(id);
  return toPlain(row);
}

// Deletes an entry (Dashboard → Alumni, or Executives → Revert). A linked alumni login becomes a student login,
// so nobody is left with an alumni login and no alumni profile; delete the user in Dashboard → Users if the
// login isn't needed at all. → { name, restoredStudent }
export async function deleteAlumni(id) {
  assertId(id, 'alumni');
  const row = await AlumniProfile.findById(id);
  if (!row) throw notFound('Alumni entry');
  let restoredStudent = false;
  if (row.user) {
    const user = await User.findById(row.user);
    if (user) {
      if (user.role === 'alumni') {
        user.role = 'student';
        await user.save();
        restoredStudent = true;
      }
    }
  }
  await row.deleteOne();
  return { name: row.name, restoredStudent };
}

// Dashboard → Alumni → Reject (pending entries only). → { name, email, reason, removedAccount }
// A sign-up that was never approved is removed with its login, so the person can register again with
// correct details. An entry whose login is already active (or that has no login) stays unlisted, with the reason.
export async function rejectAlumni(id, input = {}) {
  assertId(id, 'alumni');
  const reason = str(input.reason, 1000);
  if (!reason) throw new HttpError(400, 'Write the reason for rejecting — it is emailed to the alumnus.');
  const row = await AlumniProfile.findById(id);
  if (!row) throw notFound('Alumni entry');
  if (row.approved) throw new HttpError(409, 'This alumnus is already listed. Use “Hide” to take the entry off the website.');
  const user = row.user ? await User.findById(row.user) : null;
  const email = user?.email || row.links?.email || '';
  const name = user?.name || row.name;
  if (user?.status === 'pending' && user.role === 'alumni') {
    await Promise.all([user.deleteOne(), row.deleteOne()]);
    return { name, email, reason, removedAccount: true };
  }
  row.rejectReason = reason;
  row.rejectedAt = new Date();
  await row.save();
  return { name, email, reason, removedAccount: false };
}

export async function countAlumni() {
  const [approved, pending, hidden] = await Promise.all([
    AlumniProfile.countDocuments({ approved: true }),
    AlumniProfile.countDocuments({ approved: false }),
    AlumniProfile.countDocuments({ hideProfile: true }),
  ]);
  return { approved, pending, hidden };
}
