'use client';
import Swal from 'sweetalert2';

// SweetAlert2 popups that follow the site's light/dark theme and brand colour.
const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const theme = () => (typeof document !== 'undefined' && document.documentElement.classList.contains('dark') ? 'dark' : 'light');
const base = () => ({ theme: theme(), confirmButtonColor: '#f97316', heightAuto: false });

// One popup listing every problem: [{ label, message }] or plain strings.
export function alertProblems(title, problems, { intro, onClose } = {}) {
  const items = problems
    .map((p) => (typeof p === 'string' ? `<li>${escape(p)}</li>` : `<li><b>${escape(p.label)}</b> — ${escape(p.message)}</li>`))
    .join('');
  return Swal.fire({
    ...base(),
    icon: 'error',
    title,
    html:
      (intro ? `<p style="margin:0 0 .75rem">${escape(intro)}</p>` : '') +
      `<ul style="text-align:left;margin:0;padding-left:1.25rem;line-height:1.7;font-size:.95rem">${items}</ul>`,
    confirmButtonText: 'OK, I will fix it',
    didClose: onClose,
  });
}

export function alertError(title, message) {
  return Swal.fire({ ...base(), icon: 'error', title, text: message, confirmButtonText: 'OK' });
}

export function alertSuccess(title, message) {
  return Swal.fire({ ...base(), icon: 'success', title, text: message, confirmButtonText: 'OK' });
}
