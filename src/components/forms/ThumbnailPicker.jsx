'use client';
import { useRef, useState } from 'react';
import { FaCamera } from 'react-icons/fa';
import { frameToFile } from '@/lib/media-upload';
import { uploadImage } from './ImageField';
import { apiError } from '@/lib/api-client';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import Alert from '@/components/ui/Alert';

// Play / scrub the video to the moment you want, then "Use this frame" → the picture is uploaded as the thumbnail.
// `src` must be on this site (/uploads/… or /api/drive/file/…) so the browser may read its pixels.
export default function ThumbnailPicker({ src, target = 'local', onPick, onClose }) {
  const video = useRef(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const use = async () => {
    setBusy(true);
    setError('');
    try {
      video.current.pause();
      const file = await frameToFile(video.current);
      onPick(await uploadImage(file, 'news', { target }));
    } catch (err) {
      setError(apiError(err, err?.message || 'Could not save the thumbnail.'));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      size="lg"
      title="Pick a thumbnail from the video"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={use} disabled={!ready || busy}><FaCamera /> {busy ? 'Saving…' : 'Use this frame'}</Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-subtle">Play or drag the video’s time bar to the moment you like, pause, then click “Use this frame”.</p>
      <video
        ref={video}
        src={src}
        controls
        muted
        playsInline
        preload="auto"
        onLoadedData={() => setReady(true)}
        onError={() => setError('This video can’t be played in the browser (e.g. some iPhone HEVC videos). Upload a picture as the thumbnail instead.')}
        className="aspect-video w-full rounded-lg bg-black"
      />
      <Alert type="error" className="mt-3">{error}</Alert>
    </Modal>
  );
}
