// Club members directory (Dashboard → Club Members and Account → Club Members).
// Members = approved membership applications. Who sees what:
//   admins           → everything
//   female members   → everything
//   male members (and members whose gender isn't set) → female members' phone, email and Facebook are hidden
// The rule is applied here, on the server — hidden details never reach the browser.
import MembershipApplication from '@/models/MembershipApplication';
import StudentProfile from '@/models/StudentProfile';
import { HttpError } from '@/server/http';
import { escapeRegex } from '@/lib/utils';
import { str } from '@/server/validate';
import { membershipPeriod } from '@/lib/membership';
import { studentIdSearch } from '@/lib/student-id';

// The viewer's rights: admins see all; students must be approved members themselves
export async function viewerFor(session) {
  if (session?.role === 'admin') return { admin: true, gender: '' };
  if (session?.role !== 'student') throw new HttpError(403, 'The member list is for club members.');
  const own = await MembershipApplication.findOne({ user: session._id, status: 'approved' }).select('gender').lean();
  if (!own) throw new HttpError(403, 'The member list opens once your club membership is approved.');
  return { admin: false, gender: own.gender || '' };
}

export async function listMembers({ batch, gender, search } = {}, viewer) {
  const filter = { status: 'approved' };
  if (batch) filter.batch = str(batch, 40);
  if (['male', 'female'].includes(gender)) filter.gender = gender;
  if (search) {
    const re = new RegExp(escapeRegex(str(search, 80)), 'i');
    filter.$or = [{ firstName: re }, { lastName: re }, { studentId: re }, { memberId: re }, ...studentIdSearch(search), { department: re }];
  }
  const [rows, batches, totals] = await Promise.all([
    MembershipApplication.find(filter)
      .select('memberId firstName lastName studentId department batch shift gender phone backupPhone personalEmail facebook bloodGroup softSkills experience user status reviewedAt createdAt joinedAt expiresAt')
      .sort({ batch: -1, firstName: 1 })
      .limit(2000)
      .lean(),
    MembershipApplication.distinct('batch', { status: 'approved' }),
    MembershipApplication.aggregate([{ $match: { status: 'approved' } }, { $group: { _id: '$gender', count: { $sum: 1 } } }]),
  ]);

  // Photo, "About you" and skills from the member's own profile (Account → Profile)
  const profiles = new Map(
    (await StudentProfile.find({ user: { $in: rows.map((r) => r.user).filter(Boolean) } }).select('user photo bio skills').lean()).map((p) => [String(p.user), p])
  );
  const seeAll = viewer.admin || viewer.gender === 'female';

  const members = rows.map((m) => {
    const hidden = !seeAll && m.gender === 'female';
    const period = membershipPeriod(m);
    return {
      _id: String(m._id),
      name: `${m.firstName} ${m.lastName}`.trim(),
      studentId: m.studentId,
      memberId: m.memberId || '',
      department: m.department,
      batch: m.batch,
      shift: m.shift,
      gender: m.gender || '',
      bloodGroup: m.bloodGroup,
      photo: (m.user && profiles.get(String(m.user))?.photo) || '',
      // Shown in the profile popup (click a card)
      softSkills: m.softSkills || [],
      experience: m.experience || '',
      bio: (m.user && profiles.get(String(m.user))?.bio) || '',
      skills: (m.user && profiles.get(String(m.user))?.skills) || [],
      memberSince: period.joinedAt,
      // Membership period (admins only)
      ...(viewer.admin && { expiresAt: period.expiresAt, expired: period.expired }),
      contactHidden: hidden,
      phone: hidden ? '' : m.phone,
      backupPhone: hidden ? '' : m.backupPhone || '',
      email: hidden ? '' : m.personalEmail,
      facebook: hidden ? '' : m.facebook,
    };
  });
  const count = (g) => totals.find((t) => (t._id || '') === g)?.count || 0;
  return {
    members,
    batches: batches.filter(Boolean).sort((a, b) => b.localeCompare(a, undefined, { numeric: true })),
    stats: { total: totals.reduce((n, t) => n + t.count, 0), male: count('male'), female: count('female'), unset: count('') },
    viewer: { admin: viewer.admin, seesAll: seeAll },
  };
}
