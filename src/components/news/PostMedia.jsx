'use client';
import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { FaChevronLeft, FaChevronRight, FaExpand, FaImages, FaPlay, FaTimes } from 'react-icons/fa';
import { drivePreviewUrl } from '@/lib/drive-link';
import { cn } from '@/lib/utils';

const isRemote = (src) => /^https?:/.test(src || '');
const driveId = (item) => item.driveId || item.src.match(/^\/api\/drive\/file\/([\w-]+)/)?.[1] || '';

// One video: Google Drive's own player for shared Drive files (no load on this server), the browser's player otherwise
function VideoPlayer({ item, autoPlay }) {
  const id = driveId(item);
  if (id && item.public !== false) {
    return (
      <iframe
        src={drivePreviewUrl(id)}
        title={item.caption || 'Video'}
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        allowFullScreen
        className="aspect-video w-full max-w-5xl rounded-lg bg-black"
      />
    );
  }
  return (
    <video src={item.src} poster={item.poster || undefined} controls autoPlay={autoPlay} playsInline preload="metadata" className="max-h-full w-auto max-w-full rounded-lg bg-black" style={{ maxHeight: 'calc(100vh - 140px)' }} />
  );
}

function Viewer({ items, index, onClose, onNavigate }) {
  const item = items[index];
  const go = useCallback((step) => onNavigate((index + step + items.length) % items.length), [index, items.length, onNavigate]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [go, onClose]);

  const nav = 'absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white backdrop-blur transition-colors hover:border-orange-500 hover:bg-orange-500';
  return (
    <div role="dialog" aria-modal="true" aria-label="Photo and video viewer" className="fixed inset-0 z-[100] flex flex-col bg-black/95" onClick={onClose}>
      <div className="flex items-center justify-between px-4 py-3 text-sm text-neutral-400" onClick={(e) => e.stopPropagation()}>
        <span>
          <span className="font-semibold text-white">{index + 1}</span> / {items.length}
        </span>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full text-lg text-white hover:bg-white/10">
          <FaTimes aria-hidden />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-20" onClick={(e) => e.stopPropagation()}>
        {items.length > 1 && (
          <button type="button" aria-label="Previous" className={cn(nav, 'left-2 sm:left-4')} onClick={() => go(-1)}>
            <FaChevronLeft aria-hidden />
          </button>
        )}
        {item.kind === 'video' ? (
          <VideoPlayer key={item.src} item={item} autoPlay />
        ) : (
          <Image
            key={item.src}
            src={item.src}
            alt={item.caption || `Photo ${index + 1}`}
            width={item.width || 1600}
            height={item.height || 1000}
            sizes="100vw"
            unoptimized={isRemote(item.src)}
            className="h-auto max-h-full w-auto max-w-full select-none rounded-lg object-contain"
            style={{ maxHeight: 'calc(100vh - 140px)' }}
          />
        )}
        {items.length > 1 && (
          <button type="button" aria-label="Next" className={cn(nav, 'right-2 sm:right-4')} onClick={() => go(1)}>
            <FaChevronRight aria-hidden />
          </button>
        )}
      </div>
      <p className="min-h-[52px] px-4 py-3 text-center text-sm text-neutral-300" onClick={(e) => e.stopPropagation()}>{item.caption}</p>
    </div>
  );
}

// "Photos & Videos" of a news post (Dashboard → News & Events → Photos & videos). Click a tile to open the viewer.
export default function PostMedia({ items = [], className }) {
  const [open, setOpen] = useState(null);
  if (!items.length) return null;
  const videos = items.filter((m) => m.kind === 'video').length;
  const photos = items.length - videos;
  // A single video plays right in the page
  const single = items.length === 1 && items[0].kind === 'video';

  return (
    <section className={className} aria-label="Photos and videos">
      <h2 className="mb-4 flex items-center gap-3 text-2xl font-bold text-ink">
        <FaImages className="text-orange-500" aria-hidden />
        {videos && photos ? 'Photos & Videos' : videos ? (videos > 1 ? 'Videos' : 'Video') : 'Photos'}
        <span className="text-sm font-normal text-subtle">
          {[photos && `${photos} photo${photos > 1 ? 's' : ''}`, videos && `${videos} video${videos > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}
        </span>
      </h2>

      {single ? (
        <figure>
          <div className="flex justify-center overflow-hidden rounded-xl border border-line/10 bg-black">
            <VideoPlayer item={items[0]} />
          </div>
          {items[0].caption && <figcaption className="mt-3 text-center text-xs italic text-subtle">{items[0].caption}</figcaption>}
        </figure>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((item, i) => {
            const thumb = item.kind === 'video' ? item.poster : item.src;
            return (
              <li key={item.src} className={cn(i === 0 && items.length > 4 && 'col-span-2 row-span-2')}>
                <button
                  type="button"
                  onClick={() => setOpen(i)}
                  aria-label={`Open ${item.kind === 'video' ? 'video' : 'photo'}${item.caption ? `: ${item.caption}` : ` ${i + 1}`}`}
                  className="group relative block aspect-[4/3] h-full w-full overflow-hidden rounded-xl border border-line/10 bg-line/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                >
                  {thumb ? (
                    <Image
                      src={thumb}
                      alt={item.caption || ''}
                      fill
                      sizes="(min-width: 1024px) 400px, (min-width: 640px) 33vw, 50vw"
                      unoptimized={isRemote(thumb)}
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <span className="absolute inset-0 bg-gradient-to-br from-neutral-800 to-neutral-950" />
                  )}
                  {item.kind === 'video' ? (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/20 transition-colors group-hover:bg-black/35">
                      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-r from-red-600 to-orange-500 text-white shadow-lg transition-transform group-hover:scale-110">
                        <FaPlay className="ml-1" aria-hidden />
                      </span>
                    </span>
                  ) : (
                    <span className="absolute right-2 top-2 flex h-8 w-8 scale-75 items-center justify-center rounded-full bg-orange-500 text-xs text-white opacity-0 transition-all group-hover:scale-100 group-hover:opacity-100">
                      <FaExpand aria-hidden />
                    </span>
                  )}
                  {item.caption && (
                    <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 pt-8 text-left text-xs font-medium text-white">
                      {item.caption}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {open !== null && <Viewer items={items} index={open} onClose={() => setOpen(null)} onNavigate={setOpen} />}
    </section>
  );
}
