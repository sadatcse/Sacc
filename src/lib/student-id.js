// University student IDs: 10 digits written 3-4-3, e.g. 241-0043-006.
// Used by the models (every saved ID is stored in this style), the pages that show IDs (older IDs saved without
// dashes still show with them) and the search boxes (an ID matches with or without dashes).
// No server-only imports — used in the browser and in scripts too.

export const STUDENT_ID_PLACEHOLDER = '241-0043-006';

// '2410043006' / '241 0043 006' / '241-0043-006' → '241-0043-006'. Anything that isn't a 10-digit ID is kept as typed.
export function formatStudentId(value) {
  const text = String(value ?? '').trim();
  if (!/^[\d\s.\-–/]+$/.test(text)) return text;
  const digits = text.replace(/\D/g, '');
  return digits.length === 10 ? `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}` : text;
}

const digitsOf = (value) => String(value ?? '').replace(/\D/g, '');

// Search helper: does `query` (typed with or without dashes) appear in this student ID?
export function studentIdMatches(id, query) {
  const q = digitsOf(query);
  return q.length >= 3 && digitsOf(id).includes(q);
}

// MongoDB search: regex source that finds the query's digits with or without dashes in between (null → no digits)
export function studentIdPattern(query) {
  const q = digitsOf(query);
  return q.length >= 3 ? q.split('').join('[-\\s]?') : null;
}

// MongoDB $or entries for a search box: [{ studentId: /2-?4-?1…/ }] when the query has 3+ digits, else []
export function studentIdSearch(query) {
  const pattern = studentIdPattern(query);
  return pattern ? [{ studentId: new RegExp(pattern) }] : [];
}
