'use client';
import { useEffect, useRef, useState } from 'react';
import {
  FaArrowLeft, FaArrowRight, FaCamera, FaGoogleDrive, FaGripVertical, FaImage, FaImages, FaPlay, FaStar, FaTimes, FaTrashAlt, FaUpload, FaVideo,
} from 'react-icons/fa';
import { apiSecure, apiError } from '@/lib/api-client';
import { captureFrame, uploadVideo } from '@/lib/media-upload';
import { driveIdFromSrc } from '@/lib/drive-link';
import { useUploadTarget } from '@/hooks/useDriveStatus';
import useDragSort from '@/hooks/useDragSort';
import { cn } from '@/lib/utils';
import { uploadImage, uploadImageData } from './ImageField';
import StorageSelect from './StorageSelect';
import ThumbnailPicker from './ThumbnailPicker';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Modal from '@/components/ui/Modal';
import Alert from '@/components/ui/Alert';

const PROVIDER = { local: ['Website', 'blue'], drive: ['Google Drive', 'green'], link: ['Link', 'gray'] };
const providerOf = (item) => item.provider || (item.src?.startsWith('/api/drive/') ? 'drive' : item.src?.startsWith('/') ? 'local' : 'link');
const captionOf = (name = '') => {
  const base = name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
  return /^(img|vid|dsc|pxl|mov|video|photo|image|screenshot|whatsapp (image|video))[\s_-]*\d/i.test(base) || /^[\d\s-]+$/.test(base) ? '' : base.slice(0, 300);
};
let counter = 0;
const newKey = () => `p${Date.now()}-${counter++}`;

function IconButton({ label, icon: Icon, className, ...props }) {
  return (
    <button type="button" title={label} aria-label={label} className={cn('flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-line/10 hover:text-ink disabled:opacity-40', className)} {...props}>
      <Icon aria-hidden />
    </button>
  );
}

// Paste Google Drive links (one per line) → photos / videos shown from Drive
function DriveLinksModal({ target, onAdd, onClose }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState([]);

  const add = async () => {
    const links = text.split(/[\s,]+/).map((l) => l.trim()).filter(Boolean);
    if (!links.length) return;
    setBusy(true);
    const failed = [];
    const added = [];
    for (const url of links) {
      try {
        const file = (await apiSecure.post('/drive/link', { url })).data.data;
        const item = { kind: file.kind, src: file.src, width: file.width, height: file.height, caption: captionOf(file.name), ...(file.kind === 'video' && { public: file.public }) };
        if (file.kind === 'video') {
          // Google's picture of the video, when it already has one
          item.poster = await apiSecure.post('/drive/thumbnail', { id: file.id, target }).then((r) => r.data.data.url, () => '');
        }
        added.push(item);
      } catch (err) {
        failed.push(`${url.length > 60 ? `${url.slice(0, 57)}…` : url} — ${apiError(err, 'could not be added')}`);
      }
    }
    if (added.length) onAdd(added);
    setBusy(false);
    setErrors(failed);
    if (!failed.length) onClose();
    else setText(failed.map((f) => f.split(' — ')[0]).join('\n'));
  };

  return (
    <Modal
      open
      title="Add photos & videos from Google Drive"
      onClose={busy ? undefined : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={add} disabled={busy || !text.trim()}><FaGoogleDrive /> {busy ? 'Adding…' : 'Add'}</Button>
        </>
      }
    >
      <ol className="mb-3 list-decimal space-y-1 pl-5 text-sm text-subtle">
        <li>In Google Drive, right-click the photo or video → <b>Share</b>.</li>
        <li>Under “General access” choose <b>Anyone with the link</b>, then <b>Copy link</b>.</li>
        <li>Paste the links here — one per line.</li>
      </ol>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        disabled={busy}
        placeholder={'https://drive.google.com/file/d/…/view?usp=sharing\nhttps://drive.google.com/file/d/…/view?usp=sharing'}
        className="w-full rounded-lg border border-line/20 bg-surface px-3 py-2 font-mono text-xs text-ink placeholder-faint focus:border-primary-500 focus:outline-none"
      />
      {errors.length > 0 && <Alert type="error" className="mt-3">{errors.join(' · ')}</Alert>}
    </Modal>
  );
}

/**
 * "Photos & videos" of a news post: upload photos and videos (to this website or Google Drive), add Google Drive
 * links, drag to reorder, captions, video thumbnails (automatic, picked from a frame, uploaded, or Google's).
 *   <MediaEditor items={values.media} onChange={(update) => …} onBusyChange={setUploading} onSetCover={(src) => …} />
 * `onChange` receives an updater function (list → new list), so uploads finishing later never lose other edits.
 */
export default function MediaEditor({ items = [], onChange, onBusyChange, onSetCover, disabled }) {
  const { target, setTarget, drive } = useUploadTarget();
  const [pending, setPending] = useState([]); // uploads in progress: { key, kind, name, preview, progress, error, controller }
  const [linking, setLinking] = useState(false);
  const [picking, setPicking] = useState(null); // index of the video whose frame is being picked
  const [working, setWorking] = useState(null); // index of an item whose thumbnail is being changed
  const [notice, setNotice] = useState('');
  const photoInput = useRef(null);
  const videoInput = useRef(null);
  const thumbInput = useRef(null);
  const thumbTarget = useRef(null);
  const queue = useRef(Promise.resolve());

  const update = (fn) => onChange((list) => fn(Array.isArray(list) ? list : []));
  const busy = pending.some((p) => !p.error);
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  const move = (from, to) => {
    if (to < 0 || to >= items.length || from === to) return;
    update((list) => {
      const next = [...list];
      next.splice(to, 0, next.splice(from, 1)[0]);
      return next;
    });
  };
  const { dragging, itemProps, handleProps } = useDragSort(move, { disabled });

  const setItem = (index, patch) => update((list) => list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const remove = (index) => update((list) => list.filter((_, i) => i !== index));
  const append = (added) => update((list) => [...list, ...added.filter((a) => !list.some((x) => x.src === a.src))]);

  const patchPending = (key, patch) => setPending((list) => list.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const dropPending = (key) =>
    setPending((list) => {
      const gone = list.find((p) => p.key === key);
      if (gone?.preview?.startsWith('blob:')) URL.revokeObjectURL(gone.preview);
      return list.filter((p) => p.key !== key);
    });

  // One upload at a time, in the order the files were chosen
  const enqueue = (files, kind) => {
    const jobs = files.map((file) => ({ file, key: newKey(), controller: new AbortController(), where: target }));
    setPending((list) => [
      ...list,
      ...jobs.map(({ file, key, controller }) => ({ key, kind, name: file.name, preview: kind === 'image' ? URL.createObjectURL(file) : '', progress: 0, controller })),
    ]);
    for (const job of jobs) queue.current = queue.current.then(() => (kind === 'image' ? photoJob(job) : videoJob(job)));
  };

  const photoJob = async ({ file, key, controller, where }) => {
    if (controller.signal.aborted) return;
    try {
      const data = await uploadImageData(file, 'news', { target: where });
      append([{ kind: 'image', src: data.url, width: data.width, height: data.height, caption: captionOf(file.name) }]);
      dropPending(key);
    } catch (err) {
      patchPending(key, { error: apiError(err, 'Upload failed.') });
    }
  };

  const videoJob = async ({ file, key, controller, where }) => {
    if (controller.signal.aborted) return;
    try {
      // Automatic thumbnail: a frame from the start of the video (skipped if the browser can't play this format)
      let thumb = null;
      try {
        thumb = await captureFrame(file);
        patchPending(key, { preview: URL.createObjectURL(thumb.file) });
      } catch {
        /* no automatic thumbnail — one can be picked or uploaded afterwards */
      }
      const video = await uploadVideo(file, { target: where, signal: controller.signal, onProgress: (progress) => patchPending(key, { progress }) });
      const poster = thumb ? await uploadImage(thumb.file, 'news', { target: where }).catch(() => '') : '';
      append([
        {
          kind: 'video',
          src: video.url,
          ...(video.driveId && { public: video.public }),
          ...(poster && { poster }),
          width: thumb?.width || video.width,
          height: thumb?.height || video.height,
          caption: captionOf(file.name),
        },
      ]);
      if (!poster) setNotice(`“${file.name}” has no thumbnail yet — use the camera button to pick a frame, or upload a picture.`);
      dropPending(key);
    } catch (err) {
      if (controller.signal.aborted) dropPending(key);
      else patchPending(key, { error: apiError(err, err?.message || 'Upload failed.') });
    }
  };

  const changeThumb = async (index, job) => {
    setWorking(index);
    setNotice('');
    try {
      setItem(index, { poster: await job() });
    } catch (err) {
      setNotice(apiError(err, err?.message || 'Could not change the thumbnail.'));
    } finally {
      setWorking(null);
    }
  };

  const pickFiles = (e, kind) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (files.length) enqueue(files, kind);
  };

  const locked = disabled;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onClick={() => photoInput.current?.click()} disabled={locked}><FaImages /> Add photos</Button>
        <Button size="sm" variant="secondary" onClick={() => videoInput.current?.click()} disabled={locked}><FaVideo /> Add videos</Button>
        <Button size="sm" variant="secondary" onClick={() => setLinking(true)} disabled={locked}><FaGoogleDrive className="text-green-600 dark:text-green-400" /> Google Drive link</Button>
        <StorageSelect target={target} onChange={setTarget} drive={drive} disabled={locked} className="sm:ml-auto" />
      </div>
      <input ref={photoInput} type="file" accept="image/*,.heic,.heif" multiple hidden onChange={(e) => pickFiles(e, 'image')} />
      <input ref={videoInput} type="file" accept="video/*,.mp4,.mov,.webm,.mkv,.m4v" multiple hidden onChange={(e) => pickFiles(e, 'video')} />
      <input
        ref={thumbInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          const index = thumbTarget.current;
          if (file && index !== null) changeThumb(index, () => uploadImage(file, 'news', { target }));
        }}
      />

      {notice && <Alert type="info" className="mt-3">{notice}</Alert>}

      {items.length === 0 && pending.length === 0 ? (
        <button
          type="button"
          onClick={() => photoInput.current?.click()}
          disabled={locked}
          className="mt-3 flex w-full flex-col items-center rounded-xl border border-dashed border-line/25 py-10 text-center text-sm text-subtle hover:border-primary-500"
        >
          <FaImages className="text-3xl text-faint" aria-hidden />
          <span className="mt-2 font-medium text-body">No photos or videos yet</span>
          <span className="mt-0.5">They show as a gallery under the post. Add as many as you like.</span>
        </button>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {items.map((item, i) => {
            const [providerLabel, providerColor] = PROVIDER[providerOf(item)] || PROVIDER.link;
            const isVideo = item.kind === 'video';
            const thumb = isVideo ? item.poster : item.src;
            const canPickFrame = isVideo && item.src.startsWith('/');
            const changing = working === i;
            return (
              <li
                key={item.src}
                {...itemProps(i)}
                className={cn(
                  'overflow-hidden rounded-xl border bg-surface transition-shadow',
                  dragging === i ? 'border-primary-500 opacity-70 shadow-lg' : 'border-line/10'
                )}
              >
                <div className="relative aspect-video bg-line/10">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element -- dashboard preview of any stored / linked picture
                    <img src={thumb} alt="" draggable={false} className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full flex-col items-center justify-center gap-1 text-faint">
                      {isVideo ? <FaVideo className="text-2xl" aria-hidden /> : <FaImage className="text-2xl" aria-hidden />}
                      {isVideo && <span className="text-[10px]">No thumbnail</span>}
                    </span>
                  )}
                  {isVideo && (
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white"><FaPlay className="ml-0.5 text-xs" aria-hidden /></span>
                    </span>
                  )}
                  <span className="absolute left-1.5 top-1.5 flex flex-wrap gap-1">
                    <span className="rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-bold text-white">{i + 1}</span>
                    <Badge color={isVideo ? 'red' : 'gray'} className="!px-2 !text-[10px] shadow">{isVideo ? 'Video' : 'Photo'}</Badge>
                    <Badge color={providerColor} className="!px-2 !text-[10px] shadow">{providerLabel}</Badge>
                  </span>
                  <button {...handleProps(i)} className="absolute bottom-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-md bg-black/55 text-white">
                    <FaGripVertical aria-hidden />
                  </button>
                  {changing && <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-xs font-medium text-white">Saving thumbnail…</span>}
                </div>
                <div className="p-2">
                  <input
                    value={item.caption || ''}
                    onChange={(e) => setItem(i, { caption: e.target.value })}
                    placeholder="Caption (optional)"
                    disabled={locked}
                    className="h-8 w-full rounded-md border border-line/15 bg-surface px-2 text-xs text-ink placeholder-faint focus:border-primary-500 focus:outline-none"
                  />
                  <div className="mt-1.5 flex flex-wrap items-center">
                    <IconButton label="Move earlier" icon={FaArrowLeft} disabled={locked || i === 0} onClick={() => move(i, i - 1)} />
                    <IconButton label="Move later" icon={FaArrowRight} disabled={locked || i === items.length - 1} onClick={() => move(i, i + 1)} />
                    {!isVideo && onSetCover && <IconButton label="Use as the cover image" icon={FaStar} disabled={locked} onClick={() => onSetCover(item.src)} />}
                    {canPickFrame && <IconButton label="Thumbnail: pick a frame from the video" icon={FaCamera} disabled={locked || changing} onClick={() => setPicking(i)} />}
                    {isVideo && (
                      <IconButton
                        label="Thumbnail: upload a picture"
                        icon={FaUpload}
                        disabled={locked || changing}
                        onClick={() => {
                          thumbTarget.current = i;
                          thumbInput.current?.click();
                        }}
                      />
                    )}
                    {isVideo && providerOf(item) === 'drive' && (
                      <IconButton
                        label="Thumbnail: use Google Drive’s picture"
                        icon={FaGoogleDrive}
                        disabled={locked || changing}
                        onClick={() => changeThumb(i, async () => (await apiSecure.post('/drive/thumbnail', { id: item.driveId || driveIdFromSrc(item.src), target })).data.data.url)}
                      />
                    )}
                    {isVideo && item.poster && <IconButton label="Remove the thumbnail" icon={FaTimes} disabled={locked || changing} onClick={() => setItem(i, { poster: '' })} />}
                    <IconButton label="Remove from the post" icon={FaTrashAlt} className="ml-auto hover:!bg-red-500/10 hover:!text-red-600" disabled={locked} onClick={() => remove(i)} />
                  </div>
                </div>
              </li>
            );
          })}

          {pending.map((p) => (
            <li key={p.key} className={cn('overflow-hidden rounded-xl border bg-surface', p.error ? 'border-red-500/40' : 'border-primary-500/40')}>
              <div className="relative aspect-video bg-line/10">
                {p.preview ? (
                  // eslint-disable-next-line @next/next/no-img-element -- local preview of a file being uploaded
                  <img src={p.preview} alt="" className="h-full w-full object-cover opacity-70" />
                ) : (
                  <span className="flex h-full items-center justify-center text-faint">{p.kind === 'video' ? <FaVideo className="text-2xl" aria-hidden /> : <FaImage className="text-2xl" aria-hidden />}</span>
                )}
                {!p.error && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="rounded-full bg-black/65 px-3 py-1 text-xs font-semibold text-white">
                      {p.kind === 'video' && p.progress > 0 ? `${Math.round(p.progress * 100)}%` : 'Waiting…'}
                    </span>
                  </span>
                )}
              </div>
              <div className="p-2">
                <p className="truncate text-xs font-medium text-ink" title={p.name}>{p.name}</p>
                {p.error ? (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">{p.error}</p>
                ) : (
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line/10">
                    <div className="h-full bg-primary-500 transition-all" style={{ width: `${Math.max(3, (p.progress || 0) * 100)}%` }} />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    p.controller?.abort();
                    dropPending(p.key);
                  }}
                  className="mt-1.5 text-xs text-subtle hover:text-red-600"
                >
                  {p.error ? 'Dismiss' : 'Cancel'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 text-xs leading-relaxed text-subtle">
        Drag the <FaGripVertical className="inline" aria-hidden /> handle (or use the arrows) to change the order. Videos: MP4 plays everywhere (MOV / WebM also work), up to 500 MB; big files upload in pieces, so keep this tab open until they finish.
        A thumbnail is taken from the video automatically — change it with <FaCamera className="inline" aria-hidden /> (pick a frame) or <FaUpload className="inline" aria-hidden /> (upload a picture).
      </p>

      {linking && <DriveLinksModal target={target} onAdd={append} onClose={() => setLinking(false)} />}
      {picking !== null && items[picking] && (
        <ThumbnailPicker
          src={items[picking].src}
          target={target}
          onClose={() => setPicking(null)}
          onPick={(poster) => {
            setItem(picking, { poster });
            setPicking(null);
          }}
        />
      )}
    </div>
  );
}
