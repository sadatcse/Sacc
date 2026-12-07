// Committee position types (Dashboard → Executives → Manage types; stored in Setting key `committee`).
// Each type is a group on /executives, shown in this order:
//   value       — stored on CommitteePosition.type (never changes once created)
//   label       — one person, in the dashboard and on profiles ("Faculty Advisor")
//   heading     — the group title on /executives ("Faculty Advisors")
//   certificate — its members get a student executive certificate (Dashboard → Certificates)
// The two built-in types can be renamed but not removed: 'advisor' people sign the certificates by default,
// 'executive' people are the student executives (certificates, the club contacts on /contact).
export const BUILTIN_COMMITTEE_TYPES = ['advisor', 'executive'];
export const MAX_COMMITTEE_TYPES = 12;

export const DEFAULT_COMMITTEE_TYPES = [
  { value: 'advisor', label: 'Faculty Advisor', heading: 'Faculty Advisors', certificate: false },
  { value: 'executive', label: 'Student Executive', heading: 'Student Executives', certificate: true },
];

// value → type, with a readable fallback for a value whose type was removed
export function committeeTypeOf(types, value) {
  return (types || DEFAULT_COMMITTEE_TYPES).find((t) => t.value === value) || { value, label: value, heading: value, certificate: false };
}
