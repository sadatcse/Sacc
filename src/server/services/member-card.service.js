// Account → Certificates: the signed-in member's shareable membership card (PNG, drawn by src/lib/member-card.jsx)
import connectDB from '@/lib/db';
import MembershipApplication from '@/models/MembershipApplication';
import { membershipPeriod } from '@/lib/membership';
import { formatStudentId } from '@/lib/student-id';
import { SHIFT_OPTIONS } from '@/config/membership';
import { HttpError } from '@/server/http';

// The user's approved membership (newest first), or null. withPhoto → the photo bytes too.
async function approvedMembership(userId, { withPhoto = false } = {}) {
  await connectDB();
  const query = MembershipApplication.findOne({ user: userId, status: 'approved' }).sort({ reviewedAt: -1, createdAt: -1 });
  if (withPhoto) query.select('+photo.data');
  return query.lean();
}

const shiftLabel = (value) => SHIFT_OPTIONS.find((s) => s.value === value)?.label || value || '';

function cardFields(app) {
  const period = membershipPeriod(app);
  return {
    name: `${app.firstName} ${app.lastName}`.trim(),
    memberId: app.memberId || '',
    studentId: formatStudentId(app.studentId),
    department: app.department,
    batch: app.batch,
    shift: shiftLabel(app.shift),
    joinedAt: period?.joinedAt || null,
    expiresAt: period?.expiresAt || null,
    expired: Boolean(period?.expired),
  };
}

// For the page: card details without the photo, or null when the user isn't an approved member
export async function getMemberCardSummary(userId) {
  const app = await approvedMembership(userId);
  return app ? cardFields(app) : null;
}

// For the PNG route: card details + the photo (JPEG/PNG bytes, or null)
export async function getMemberCardData(userId) {
  const app = await approvedMembership(userId, { withPhoto: true });
  if (!app) throw new HttpError(404, 'The membership card is for approved club members.');
  const raw = app.photo?.data ? Buffer.from(app.photo.data.buffer ?? app.photo.data) : null;
  return { ...cardFields(app), photo: raw ? { data: raw, contentType: app.photo.contentType || 'image/jpeg' } : null };
}
