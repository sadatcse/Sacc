// Options for the club membership application (/join) — shared by the form, the API and the dashboard.
export const TSHIRT_SIZES = ['S', 'M', 'L', 'XL', 'XXL', '3XL'];
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const GENDER_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];
export const SHIFT_OPTIONS = [
  { value: 'day', label: 'Day' },
  { value: 'evening', label: 'Evening' },
];

// Batches students can choose on the Join form: 22 batches that move forward one every 4-month term
// (Jan–Apr, May–Aug, Sep–Dec). Sep–Dec 2026 = 27 to 48, Jan–Apr 2027 = 28 to 49, May–Aug 2027 = 29 to 50, …
const BATCH_BASE = { year: 2026, term: 2, first: 27 }; // term: 0 = Jan–Apr, 1 = May–Aug, 2 = Sep–Dec
export const BATCH_COUNT = 22;

export function batchRange(date = new Date()) {
  // Bangladesh calendar month, so the list changes at midnight in Dhaka
  const [year, month] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: 'numeric' })
    .formatToParts(date)
    .filter((p) => p.type === 'year' || p.type === 'month')
    .map((p) => Number(p.value));
  const terms = (year - BATCH_BASE.year) * 3 + (Math.floor((month - 1) / 4) - BATCH_BASE.term);
  const first = BATCH_BASE.first + Math.max(0, terms);
  return Array.from({ length: BATCH_COUNT }, (_, i) => String(first + i));
}

// The most soft skills an applicant can pick
export const MAX_SOFT_SKILLS = 3;

// Payment methods (bKash, Nagad, cash, cheque…) are set in Dashboard → Payment Methods — see src/config/payment-methods.js

export const SOFT_SKILLS = [
  'Leadership', 'Communication', 'Team Work', 'Problem Solving',
  'Time Management', 'Public Speaking', 'Event Management', 'Project Management',
  'Photography', 'Cinematography', 'Graphic Design', 'Video Editing',
  'Motion Graphics', 'Content Writing', 'Acting', 'Singing',
];

// Every new application is a draft until an admin reviews it
export const APPLICATION_STATUSES = [
  { value: 'draft', label: 'Draft (new)', color: 'amber' },
  { value: 'approved', label: 'Approved', color: 'green' },
  { value: 'rejected', label: 'Rejected', color: 'red' },
  { value: 'alumni', label: 'Moved to Alumni', color: 'blue' }, // Convert to Alumni — no longer a member
  { value: 'draft', label: 'Not completed', color: 'gray' }, // donation started, payment never submitted
];
// Automatic reminders for unfinished donations, counted from when the donor started (30 min, 3 days, 7 days)
export const DONATION_REMINDER_DELAYS = [30 * 60 * 1000, 3 * 24 * 60 * 60 * 1000, 7 * 24 * 60 * 60 * 1000];

export const PHOTO_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// A membership lasts this many years from approval; members renew for 1–3 years at a time
export const MEMBERSHIP_TERM_YEARS = 1;
export const RENEW_YEARS = [1, 2, 3];

// Money received: the joining fee (from the application), renewals (members) and donations (alumni)
export const PAYMENT_TYPES = [
  { value: 'membership', label: 'Membership fee', color: 'blue' },
  { value: 'renewal', label: 'Renewal', color: 'green' },
  { value: 'donation', label: 'Donation', color: 'amber' },
];
export const PAYMENT_STATUSES = [
  { value: 'pending', label: 'Waiting for check', color: 'amber' },
  { value: 'verified', label: 'Received', color: 'green' },
  { value: 'rejected', label: 'Rejected', color: 'red' },
];
