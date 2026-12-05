'use client';
import { useRef, useState } from 'react';
import { FaCloudUploadAlt, FaGoogleDrive, FaImage, FaTimes } from 'react-icons/fa';
import { apiSecure, apiError } from '@/lib/api-client';
import { parseDriveLink } from '@/lib/drive-link';
import { useUploadTarget } from '@/hooks/useDriveStatus';
import { cn } from '@/lib/utils';
import { uploadPreset } from '@/lib/upload-presets';
import StorageSelect from './StorageSelect';

const toBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

// Folders with a preset (src/lib/upload-presets.js, e.g. executives): always resized to `maxEdge` and compressed
// (WebP, JPEG where WebP isn't supported) — quality steps down from maxQuality to minQuality until ≤ maxBytes.
async function compressToPreset(file, { maxEdge, maxQuality, minQuality, maxBytes }) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; // transparent PNGs → white background
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  let blob = null;
  for (let q = maxQuality; q >= minQuality; q -= 5) {
    blob = await toBlob(canvas, 'image/webp', q / 100);
    if (blob?.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', q / 100);
    if (!blob || blob.size <= maxBytes) break;
  }
  if (!blob) return file;
  const ext = blob.type === 'image/webp' ? '.webp' : '.jpg';
  return new File([blob], file.name.replace(/\.\w+$/, '') + ext, { type: blob.type });
}

// Shrinks big phone photos in the browser before upload (max 2400 px, JPEG) so uploads stay quick on slow
// connections. The server re-encodes everything to WebP anyway; any failure just sends the original file.
async function shrink(file, folder) {
  if (!window.createImageBitmap || file.type === 'image/gif') return file;
  const preset = uploadPreset(folder);
  if (preset) return compressToPreset(file, preset).catch(() => file);
  if (file.size < 1.5 * 1024 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }) : file;
  } catch {
    return file;
  }
}

// Uploads one image → { url, width, height, size, provider }. `folder`: news | about | executives | alumni | profiles | general
// `target`: 'local' (this website, /uploads/…) or 'drive' (Google Drive, /api/drive/file/… — admins only)
export async function uploadImageData(file, folder = 'general', { target = 'local' } = {}) {
  const form = new FormData();
  form.append('file', await shrink(file, folder));
  form.append('folder', folder);
  form.append('target', target);
  const res = await apiSecure.post('/uploads', form);
  return res.data.data;
}

// Uploads one image → its URL
export async function uploadImage(file, folder = 'general', options) {
  return (await uploadImageData(file, folder, options)).url;
}

// A Google Drive share link → the photo's address on this site (/api/drive/file/<id>). Admins only.
export async function imageFromDriveLink(url) {
  const res = await apiSecure.post('/drive/link', { url, kind: 'image' });
  return res.data.data;
}

/**
 * Photo field: paste an image link OR upload a file (button or drag & drop), with a preview.
 *   <ImageField label="Photo" name="photo" value={url} onChange={(url) => …} folder="executives" />
 * In EntityForm: { name: 'photo', label: 'Photo', type: 'image', folder: 'executives' }
 * `drive` (admin pages): choose "Save to: This website | Google Drive", and a pasted Google Drive share link is
 * turned into a photo shown from Drive.
 */
export default function ImageField({ label, name, value = '', onChange, folder = 'general', placeholder = 'https://… or upload', help, required, disabled, aspect = 'square', drive = false }) {
  const input = useRef(null);
  const storage = useUploadTarget({ enabled: drive });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [broken, setBroken] = useState(false);

  const upload = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(heic|heif)$/i.test(file.name)) return setError('Choose an image file (JPG, PNG, WebP…).');
    setBusy(true);
    setError('');
    try {
      onChange(await uploadImage(file, folder, { target: drive ? storage.target : 'local' }));
      setBroken(false);
    } catch (err) {
      setError(apiError(err, 'Upload failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  // Pasted Google Drive link → /api/drive/file/<id> (the file must be shared "Anyone with the link")
  const fromDrive = async (link) => {
    setBusy(true);
    setError('');
    try {
      onChange((await imageFromDriveLink(link)).src);
      setBroken(false);
    } catch (err) {
      setError(apiError(err, 'Could not add this Google Drive photo.'));
    } finally {
      setBusy(false);
    }
  };

  const locked = disabled || busy;
  return (
    <div>
      {label && (
        <label htmlFor={name} className="mb-1 block text-sm font-medium text-body">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      <div className="flex items-start gap-3">
        {/* Preview — also a drop zone */}
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (!locked) upload(e.dataTransfer.files?.[0]);
          }}
          disabled={locked}
          title="Click or drop an image here"
          className={cn(
            'relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-canvas-2 text-faint transition-colors',
            aspect === 'wide' ? 'h-20 w-32' : 'h-20 w-20',
            dragging ? 'border-primary-500 ring-2 ring-primary-500/30' : 'border-dashed border-line/25 hover:border-primary-500'
          )}
        >
          {value && !broken ? (
            // eslint-disable-next-line @next/next/no-img-element -- preview of any URL the admin pasted
            <img src={value} alt="" onError={() => setBroken(true)} className="h-full w-full object-cover" />
          ) : (
            <FaImage className="text-2xl" aria-hidden />
          )}
          {busy && <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-[11px] font-semibold text-white">Uploading…</span>}
        </button>

        <div className="min-w-0 flex-1 space-y-2">
          <input
            id={name}
            name={name}
            value={value}
            onChange={(e) => {
              setBroken(false);
              const text = e.target.value.trim();
              if (drive && /^https?:\/\//.test(text) && parseDriveLink(text)) fromDrive(text);
              else onChange(e.target.value);
            }}
            placeholder={placeholder}
            required={required}
            disabled={locked}
            className="w-full rounded-lg border border-line/20 bg-surface px-3 py-2 text-sm text-ink placeholder-faint focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-100 disabled:opacity-60 dark:focus:ring-primary-500/20"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={locked}
              className="inline-flex items-center gap-1.5 rounded-md border border-line/20 bg-surface px-2.5 py-1 text-xs font-medium text-body hover:border-primary-500 hover:text-primary-600 disabled:opacity-60 dark:hover:text-primary-400"
            >
              <FaCloudUploadAlt aria-hidden /> {busy ? 'Uploading…' : value ? 'Upload new' : 'Upload image'}
            </button>
            {value && (
              <button type="button" onClick={() => onChange('')} disabled={locked} className="inline-flex items-center gap-1 text-xs text-subtle hover:text-red-600">
                <FaTimes aria-hidden /> Remove
              </button>
            )}
            {broken && value && <span className="text-xs text-amber-700 dark:text-amber-300">The image at this link can’t be loaded.</span>}
            {drive && value.startsWith('/api/drive/') && (
              <span className="inline-flex items-center gap-1 text-xs text-green-700 dark:text-green-400"><FaGoogleDrive aria-hidden /> From Google Drive</span>
            )}
          </div>
          {drive && <StorageSelect target={storage.target} onChange={storage.setTarget} drive={storage.drive} disabled={locked} compact />}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/*,.heic,.heif"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            upload(file);
          }}
        />
      </div>
      {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
      {help && <p className="mt-1 text-xs text-subtle">{help}</p>}
      {drive && <p className="mt-1 text-xs text-subtle">You can also paste a Google Drive photo link (shared “Anyone with the link”).</p>}
    </div>
  );
}
