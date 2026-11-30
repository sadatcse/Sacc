'use client';
import { useEffect, useState } from 'react';
import { FaCheckCircle, FaCopy, FaExternalLinkAlt, FaGoogleDrive, FaPlug, FaUnlink } from 'react-icons/fa';
import { apiSecure, apiError } from '@/lib/api-client';
import { formatBytes } from '@/lib/media-upload';
import { cn } from '@/lib/utils';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Alert from '@/components/ui/Alert';
import { FormSkeleton } from '@/components/loading/PageSkeletons';

const inputClass = 'w-full rounded-lg border border-line/20 bg-surface px-3 py-2 text-sm text-ink placeholder-faint focus:border-primary-500 focus:outline-none';

function CopyField({ value }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-1 flex items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded-md border border-line/15 bg-canvas px-2 py-1.5 text-xs text-ink">{value}</code>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          navigator.clipboard?.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        <FaCopy /> {copied ? 'Copied' : 'Copy'}
      </Button>
    </div>
  );
}

// Dashboard → Settings → Google Drive: connect the club's Google account so photos and videos can be saved in Drive
export default function DriveSettings() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ clientId: '', clientSecret: '' });
  const [busy, setBusy] = useState('');
  const [status, setStatus] = useState({ type: '', message: '' });

  useEffect(() => {
    // Back from Google's consent page: /dashboard/settings?drive=connected|error&message=…#google-drive
    const params = new URLSearchParams(window.location.search);
    const result = params.get('drive');
    if (result) window.history.replaceState(null, '', `${window.location.pathname}#google-drive`);

    apiSecure
      .get('/drive?check=1')
      .then((res) => {
        setData(res.data.data);
        setForm({ clientId: res.data.data.clientId || '', clientSecret: '' });
        if (result) {
          setStatus(result === 'connected' ? { type: 'success', message: 'Google Drive is connected. You can now choose “Save to: Google Drive” when uploading.' } : { type: 'error', message: params.get('message') || 'Could not connect Google Drive.' });
          setTimeout(() => document.getElementById('google-drive')?.scrollIntoView({ behavior: 'smooth' }), 300);
        }
      })
      .catch((err) => setStatus({ type: 'error', message: apiError(err, 'Could not load the Google Drive settings.') }));
  }, []);

  const run = async (name, job, okMessage) => {
    setBusy(name);
    setStatus({ type: '', message: '' });
    try {
      const res = await job();
      setData(res.data.data);
      setStatus({ type: 'success', message: res.data.message || okMessage });
    } catch (err) {
      setStatus({ type: 'error', message: apiError(err) });
    } finally {
      setBusy('');
    }
  };

  const save = () => run('save', () => apiSecure.put('/drive', form)).then(() => setForm((f) => ({ ...f, clientSecret: '' })));
  const disconnect = () => run('disconnect', () => apiSecure.delete('/drive'));

  const usage = data?.storage?.limit ? Math.min(100, Math.round((data.storage.usage / data.storage.limit) * 100)) : null;

  return (
    <div id="google-drive" className="scroll-mt-24">
      <Card className="p-0">
      <div className="flex items-start gap-3 border-b border-line/10 px-5 py-4">
        <span className="rounded-lg bg-green-50 p-2.5 text-green-600 dark:bg-green-500/15 dark:text-green-300"><FaGoogleDrive /></span>
        <div>
          <h2 className="text-base">Google Drive</h2>
          <p className="mt-0.5 text-sm text-subtle">Save gallery photos and news photos / videos in the club’s Google Drive instead of this server.</p>
        </div>
      </div>

      <div className="space-y-5 px-5 py-5">
        {!data && !status.message ? (
          <FormSkeleton cards={1} />
        ) : data ? (
          <>
            <div className={cn('flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3', data.connected ? 'border-green-500/30 bg-green-500/5' : 'border-line/15 bg-canvas')}>
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-semibold text-ink">
                  {data.connected ? <FaCheckCircle className="text-green-600" aria-hidden /> : <FaUnlink className="text-faint" aria-hidden />}
                  {data.connected ? `Connected${data.account?.email ? ` — ${data.account.email}` : ''}` : 'Not connected'}
                </p>
                <p className="mt-0.5 text-sm text-subtle">
                  {data.connected
                    ? `Uploads go into the folder “${data.folderName}” in this Drive (Gallery / News inside it).`
                    : data.configured
                      ? 'Credentials saved — click “Connect Google Drive” and allow access.'
                      : 'Follow the steps below once. It takes about 5 minutes.'}
                </p>
                {data.error && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{data.error}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {data.folderUrl && <Button size="sm" variant="secondary" href={data.folderUrl} target="_blank" rel="noopener noreferrer"><FaExternalLinkAlt /> Open folder</Button>}
                {data.connected && <Button size="sm" variant="secondary" onClick={disconnect} disabled={Boolean(busy)}><FaUnlink /> {busy === 'disconnect' ? 'Disconnecting…' : 'Disconnect'}</Button>}
                {data.configured && (
                  // A full page visit (not client navigation): the API answers with a redirect to Google
                  <a
                    href="/api/drive/connect"
                    onClick={() => setBusy('connect')}
                    className={cn('inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700', busy && 'pointer-events-none opacity-60')}
                  >
                    <FaPlug aria-hidden /> {busy === 'connect' ? 'Opening Google…' : data.connected ? 'Reconnect' : 'Connect Google Drive'}
                  </a>
                )}
              </div>
            </div>

            {usage !== null && (
              <div>
                <div className="flex justify-between text-xs text-subtle">
                  <span>Drive storage used</span>
                  <span>{formatBytes(data.storage.usage)} of {formatBytes(data.storage.limit)}</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-line/10">
                  <div className={cn('h-full rounded-full', usage > 90 ? 'bg-red-500' : 'bg-green-500')} style={{ width: `${usage}%` }} />
                </div>
              </div>
            )}

            <details className="rounded-xl border border-line/10 bg-canvas px-4 py-3 text-sm" open={!data.configured}>
              <summary className="cursor-pointer font-semibold text-ink">How to set it up (one time)</summary>
              <ol className="mt-3 list-decimal space-y-2.5 pl-5 text-body">
                <li>
                  Open <a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline dark:text-primary-400">console.cloud.google.com</a> with the club’s Google account and create a project (e.g. “Club Website”).
                </li>
                <li>
                  <b>APIs &amp; Services → Library</b> → search “Google Drive API” → <b>Enable</b>.
                </li>
                <li>
                  <b>OAuth consent screen</b> (Google Auth Platform → Branding / Audience): User type <b>External</b>, any app name, your email. Then under Audience click <b>Publish app</b> (“In production”).
                  <span className="block text-xs text-amber-700 dark:text-amber-300">Important: while it says “Testing”, Google stops the connection after 7 days.</span>
                </li>
                <li>
                  <b>Credentials → Create credentials → OAuth client ID</b> → type <b>Web application</b>. Leave “Authorized JavaScript origins” empty. Scroll down to <b>“Authorized redirect URIs”</b> and add this site’s address there (filled in automatically from the domain you are on now):
                  <CopyField value={data.redirectUri} />
                  <span className="mt-1 block text-xs text-subtle">
                    Running this website on more than one domain? One OAuth client can serve them all — open each site’s Settings and add the address shown there to the same list.
                  </span>
                </li>
                <li>Copy the <b>Client ID</b> and <b>Client secret</b> into the boxes below → <b>Save</b> → <b>Connect Google Drive</b> → choose the account → <b>Allow</b>. (Google may say the app isn’t verified — click “Advanced” → “Go to … (unsafe)”; it’s your own app.)</li>
              </ol>
              <p className="mt-3 text-xs text-subtle">The site only gets access to files it creates itself (Google’s “drive.file” permission) — it can’t see anything else in your Drive.</p>
            </details>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-body">Client ID</span>
                <input value={form.clientId} onChange={(e) => setForm((f) => ({ ...f, clientId: e.target.value.trim() }))} placeholder="1234…apps.googleusercontent.com" className={inputClass} autoComplete="off" />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-body">Client secret</span>
                <input
                  type="password"
                  value={form.clientSecret}
                  onChange={(e) => setForm((f) => ({ ...f, clientSecret: e.target.value.trim() }))}
                  placeholder={data.hasSecret ? 'Saved — leave empty to keep it' : 'GOCSPX-…'}
                  className={inputClass}
                  autoComplete="new-password"
                />
              </label>
            </div>
          </>
        ) : null}
        <Alert type={status.type || 'info'}>{status.message}</Alert>
      </div>

      {data && (
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line/10 px-5 py-3">
          <Button onClick={save} disabled={Boolean(busy) || !form.clientId || (form.clientId === data.clientId && !form.clientSecret)}>
            {busy === 'save' ? 'Saving…' : 'Save credentials'}
          </Button>
        </div>
      )}
    </Card>
    </div>
  );
}
