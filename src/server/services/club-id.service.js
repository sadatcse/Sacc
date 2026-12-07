// Unique club IDs: Member ID for approved club members (MembershipApplication.memberId, e.g. SACC-M-2026-0001)
// and Alumni ID for approved alumni (AlumniProfile.alumniId, e.g. SACC-A-2026-0001).
// The year is the join year (members) or the graduation year (alumni; else the year the entry was added); the
// number counts up within that year. IDs are given automatically on approval (and to approved people who don't
// have one yet, oldest first); admins can type a different one in the dashboard. An ID never moves to someone else.
import MembershipApplication from '@/models/MembershipApplication';
import AlumniProfile from '@/models/AlumniProfile';
import { siteConfig } from '@/config/site';
import { HttpError } from '@/server/http';
import { escapeRegex } from '@/lib/utils';
import { str } from '@/server/validate';

const ID_RE = /^[A-Z0-9][A-Z0-9-]{2,29}$/;

const KINDS = {
  member: {
    Model: MembershipApplication,
    field: 'memberId',
    letter: 'M',
    label: 'Member ID',
    missing: { status: 'approved' },
    sort: { joinedAt: 1, reviewedAt: 1, createdAt: 1 },
    yearOf: (d) => new Date(d.joinedAt || d.reviewedAt || d.createdAt || Date.now()).getFullYear(),
  },
  alumni: {
    Model: AlumniProfile,
    field: 'alumniId',
    letter: 'A',
    label: 'Alumni ID',
    missing: { approved: true },
    sort: { graduationYear: 1, createdAt: 1 },
    yearOf: (d) => d.graduationYear || new Date(d.createdAt || Date.now()).getFullYear(),
  },
};

const prefixFor = (kind, year) => `${siteConfig.shortName}-${KINDS[kind].letter}-${year}-`;

// The next free number for that prefix: highest used + 1
async function nextId(kind, year) {
  const { Model, field } = KINDS[kind];
  const prefix = prefixFor(kind, year);
  const rows = await Model.find({ [field]: { $regex: `^${escapeRegex(prefix)}\\d+$` } }).select(field).lean();
  const top = rows.reduce((max, r) => Math.max(max, Number(r[field].slice(prefix.length)) || 0), 0);
  return `${prefix}${String(top + 1).padStart(4, '0')}`;
}

// Gives one record an ID if it has none. Retries if two approvals pick the same number at once.
async function assign(kind, doc) {
  const { Model, field } = KINDS[kind];
  for (let attempt = 0; attempt < 5; attempt++) {
    const id = await nextId(kind, KINDS[kind].yearOf(doc));
    try {
      const res = await Model.updateOne({ _id: doc._id, [field]: { $exists: false } }, { $set: { [field]: id } });
      return res.modifiedCount ? id : null;
    } catch (error) {
      if (error?.code !== 11000) throw error;
    }
  }
  return null;
}

// Every approved member / alumnus without an ID gets one, oldest first. Cheap when nobody is missing one.
export async function assignMissingIds(kind) {
  const { Model, field, missing, sort } = KINDS[kind];
  const rows = await Model.find({ ...missing, [field]: { $exists: false } }).select('joinedAt reviewedAt createdAt graduationYear').sort(sort).limit(500).lean();
  for (const doc of rows) await assign(kind, doc);
  return rows.length;
}

// An ID typed by an admin: '' removes it (a new one is given while the person stays approved — see assignMissingIds).
// Returns { $set } or { $unset } for the update. Throws when it's malformed or someone else has it.
export async function cleanIdInput(kind, value, ownId) {
  const { Model, field, label } = KINDS[kind];
  const id = str(value, 40).toUpperCase().replace(/\s+/g, '');
  if (!id) return { $unset: { [field]: 1 } };
  if (!ID_RE.test(id)) throw new HttpError(400, `${label} may use letters, numbers and dashes only (3–30 characters).`);
  const taken = await Model.findOne({ [field]: id, _id: { $ne: ownId } }).select('_id').lean();
  if (taken) throw new HttpError(409, `${label} ${id} already belongs to someone else.`);
  return { $set: { [field]: id } };
}
