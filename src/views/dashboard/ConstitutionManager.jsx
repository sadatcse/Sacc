'use client';
import { useRef, useState } from 'react';
import { FaBookOpen, FaExternalLinkAlt, FaGoogleDrive, FaLink, FaSave } from 'react-icons/fa';
import useApi from '@/hooks/useApi';
import { apiSecure, apiError } from '@/lib/api-client';
import PageTitle from '@/components/dashboard/PageTitle';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Alert from '@/components/ui/Alert';
import { FormSkeleton } from '@/components/loading/PageSkeletons';

const LANGS = [
  { key: 'bangla', label: 'বাংলা (Bangla)', placeholder: 'https://drive.google.com/file/d/…/view' },
  { key: 'english', label: 'English', placeholder: 'https://drive.google.com/file/d/…/view' },
];

// One language: the live link, a box to paste a new one, and "Upload PDF to Google Drive"
function LanguageCard({ lang, current, all, onSaved }) {
  const [link, setLink] = useState(current || '');
  const [busy, setBusy] = useState('');
  const [status, setStatus] = useState({ type: '', message: '' });
  const fileInput = useRef(null);
  const dirty = link.trim() !== (current || '');

  const saveLink = async () => {
    setBusy('save');
    setStatus({ type: '', message: '' });
    try {
      const res = await apiSecure.put('/settings/constitution', { ...all, [lang.key]: link.trim() });
      onSaved(res.data.data);
      setLink(res.data.data[lang.key] || '');
      setStatus({ type: 'success', message: link.trim() ? 'Link saved — the Constitution page uses it now.' : 'Link removed — this language is hidden on the Constitution page.' });
    } catch (err) {
      setStatus({ type: 'error', message: apiError(err, 'Could not save the link.') });
    } finally {
      setBusy('');
    }
  };

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type && file.type !== 'application/pdf') {
      setStatus({ type: 'error', message: 'Choose a PDF file.' });
      return;
    }
    setBusy('upload');
    setStatus({ type: 'info', message: `Uploading ${file.name} to Google Drive…` });
    try {
      const form = new FormData();
      form.append('lang', lang.key);
      form.append('file', file);
      const res = await apiSecure.post('/settings/constitution/upload', form);
      onSaved(res.data.data);
      setLink(res.data.data[lang.key] || '');
      setStatus({ type: 'success', message: res.data.message });
    } catch (err) {
      setStatus({ type: 'error', message: apiError(err, 'Upload failed.') });
    } finally {
      setBusy('');
    }
  };

  return (
    <Card className="p-0">
      <div className="flex items-center justify-between gap-3 border-b border-line/10 px-5 py-4">
        <h2 className="flex items-center gap-2 text-base"><FaBookOpen className="text-primary-600 dark:text-primary-300" aria-hidden /> {lang.label}</h2>
        {current ? (
          <Button variant="secondary" size="sm" href={current} target="_blank"><FaExternalLinkAlt /> Open current PDF</Button>
        ) : (
          <span className="text-xs text-subtle">No PDF — hidden on the site</span>
        )}
      </div>
      <div className="space-y-4 px-5 py-5">
        <div>
          <label htmlFor={`link-${lang.key}`} className="mb-1 flex items-center gap-2 text-sm font-medium text-body"><FaLink className="text-xs" aria-hidden /> Paste a PDF link</label>
          <input
            id={`link-${lang.key}`}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            disabled={Boolean(busy)}
            placeholder={lang.placeholder}
            className="w-full rounded-lg border border-line/20 bg-surface px-3 py-2 text-sm text-ink focus:border-primary-500 focus:outline-none"
          />
          <p className="mt-1 text-xs text-subtle">Google Drive: open the PDF → Share → “Anyone with the link” → Copy link. A file on this site (/documents/…) also works.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={saveLink} disabled={Boolean(busy) || !dirty}><FaSave /> {busy === 'save' ? 'Saving…' : 'Save link'}</Button>
          <span className="text-xs text-subtle">or</span>
          <input ref={fileInput} type="file" accept="application/pdf,.pdf" className="hidden" onChange={upload} />
          <Button variant="secondary" onClick={() => fileInput.current?.click()} disabled={Boolean(busy)}>
            <FaGoogleDrive /> {busy === 'upload' ? 'Uploading…' : 'Upload PDF to Google Drive'}
          </Button>
        </div>
        <Alert type={status.type || 'info'}>{status.message}</Alert>
      </div>
    </Card>
  );
}

// Dashboard → Constitution: which PDF opens for Bangla and English on the public Constitution page (navbar)
export default function ConstitutionManager() {
  const { data, setData, loading, error } = useApi('/settings/constitution', { select: (res) => res.data });

  return (
    <>
      <PageTitle
        title="Constitution"
        description="Navbar → Constitution asks visitors for Bangla or English and opens the PDF set here. Paste a link or upload a PDF — it shows on the site right away."
        actions={<Button variant="secondary" href="/constitution" target="_blank"><FaExternalLinkAlt /> Constitution page</Button>}
      />
      <Alert type="error" className="mb-4">{error && apiError(error)}</Alert>
      {loading || !data ? (
        <FormSkeleton cards={2} />
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          {LANGS.map((lang) => (
            <LanguageCard key={`${lang.key}-${data[lang.key]}`} lang={lang} current={data[lang.key]} all={data} onSaved={setData} />
          ))}
        </div>
      )}
      <p className="mt-6 text-xs text-subtle">
        Uploads go to the club’s Google Drive (Dashboard → Settings → Google Drive must be connected) and are shared as “anyone with the link”.
      </p>
    </>
  );
}
