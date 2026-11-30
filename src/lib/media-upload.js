// Browser-side helpers for photos and videos in the dashboard (client only).
import { apiSecure } from '@/lib/api-client';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Uploads a video in 5 MB pieces (see src/server/services/media.service.js) → { url, provider, driveId?, public?, size }
 *   target: 'local' (this website) | 'drive' (Google Drive)
 *   onProgress(0…1) · signal: AbortSignal to cancel
 * A failed piece is retried a few times; the server always says where to continue, so nothing is sent twice.
 */
export async function uploadVideo(file, { target = 'local', onProgress, signal } = {}) {
  const started = await apiSecure.post('/media/uploads', { name: file.name, size: file.size, type: file.type, target }, { signal });
  const { id, chunkSize } = started.data.data;
  let received = 0;
  try {
    while (received < file.size) {
      const form = new FormData();
      form.append('offset', String(received));
      form.append('chunk', file.slice(received, received + chunkSize), 'chunk.bin');
      const base = received;
      let res;
      for (let attempt = 1; ; attempt++) {
        try {
          res = await apiSecure.post(`/media/uploads/${id}`, form, {
            signal,
            onUploadProgress: (e) => onProgress?.(Math.min(0.99, (base + Math.min(e.loaded, chunkSize)) / file.size)),
          });
          break;
        } catch (err) {
          const status = err?.response?.status;
          if (signal?.aborted || attempt >= 4 || (status && status < 500 && status !== 429)) throw err;
          await wait(1500 * attempt);
        }
      }
      received = res.data.data.received;
      onProgress?.(Math.min(0.99, received / file.size));
    }
    const done = await apiSecure.post(`/media/uploads/${id}/complete`, null, { signal });
    onProgress?.(1);
    return done.data.data;
  } catch (err) {
    apiSecure.delete(`/media/uploads/${id}`).catch(() => {});
    throw err;
  }
}

function once(target, event, timeout = 20000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), timeout);
    target.addEventListener(event, () => { clearTimeout(timer); resolve(); }, { once: true });
    target.addEventListener('error', () => { clearTimeout(timer); reject(new Error('This video cannot be played in the browser.')); }, { once: true });
  });
}

// Draws the current frame of a <video> element → JPEG File (max 1280 px wide)
export async function frameToFile(video, name = 'video-thumbnail.jpg') {
  const scale = Math.min(1, 1280 / (video.videoWidth || 1280));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round((video.videoWidth || 1280) * scale);
  canvas.height = Math.round((video.videoHeight || 720) * scale);
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
  if (!blob) throw new Error('Could not make a picture from this video.');
  return new File([blob], name, { type: 'image/jpeg' });
}

/**
 * Automatic thumbnail: a frame from early in the video (a video File or a same-site URL)
 * → { file (JPEG), width, height, duration }. Rejects when the browser can't decode the video (e.g. some iPhone HEVC).
 */
export async function captureFrame(source, { time } = {}) {
  const video = document.createElement('video');
  const objectUrl = source instanceof Blob ? URL.createObjectURL(source) : null;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = objectUrl || source;
  try {
    await once(video, 'loadeddata');
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    // Skip black fade-ins: 1 s in (or 10 % of a short clip)
    video.currentTime = time ?? Math.min(1, duration * 0.1 || 0.1);
    await once(video, 'seeked');
    const file = await frameToFile(video);
    return { file, width: video.videoWidth, height: video.videoHeight, duration };
  } finally {
    video.removeAttribute('src');
    video.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export const formatBytes = (n) => (n >= 1024 * 1024 * 1024 ? `${(n / 1024 ** 3).toFixed(1)} GB` : n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
