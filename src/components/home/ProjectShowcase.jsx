'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { HiX } from 'react-icons/hi';
import { FaExternalLinkAlt, FaUserGraduate } from 'react-icons/fa';
import { Stagger, StaggerItem } from './motion';
import { CoverImage, Panel } from './ui';

const isExternal = (src = '') => /^https?:/i.test(src);

// Popup: photo → title → "Project completed by" (name + ID) → link button.
// Phones: bottom sheet that scrolls; larger screens: centred card.
function ProjectPopup({ project, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const members = project.members || [];
  const external = isExternal(project.link);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-popup-title"
        className="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line/10 bg-surface shadow-2xl sm:max-w-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition-colors hover:bg-orange-500"
        >
          <HiX size={20} />
        </button>

        <div className="overflow-y-auto">
          <div className="relative aspect-[4/3] w-full bg-black sm:aspect-video">
            <Image src={project.image} alt={project.title} fill sizes="(min-width: 640px) 672px, 100vw" unoptimized={isExternal(project.image)} className="object-contain" />
          </div>

          <div className="space-y-5 p-5 sm:p-6">
            <h3 id="project-popup-title" className="text-xl font-bold text-ink sm:text-2xl">{project.title}</h3>

            {members.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-widest text-orange-600 dark:text-orange-400">Project completed by</p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {members.map((m, i) => (
                    <li key={`${i}-${m.name}`} className="flex items-center gap-3 rounded-lg border border-line/10 bg-canvas/60 px-3 py-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-400">
                        <FaUserGraduate aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-ink">{m.name}</span>
                        {m.studentId && <span className="block font-mono text-xs text-muted">ID {m.studentId}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {project.link && (
              <a
                href={project.link}
                {...(external && { target: '_blank', rel: 'noopener noreferrer' })}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-600 to-orange-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 transition-opacity hover:opacity-90 sm:w-auto sm:inline-flex"
              >
                <FaExternalLinkAlt className="text-xs" aria-hidden /> View project
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Home page "Project Showcase" grid — each card opens the popup
export default function ProjectShowcase({ projects }) {
  const [open, setOpen] = useState(null);
  return (
    <>
      <Stagger className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
        {projects.map((project, i) => (
          <StaggerItem key={`${i}-${project.title}`}>
            <button type="button" onClick={() => setOpen(project)} className="group block h-full w-full text-left" aria-haspopup="dialog">
              <Panel className="h-full overflow-hidden transition-colors group-hover:border-orange-500/60">
                <CoverImage src={project.image} alt={project.title} sizes="(min-width: 1024px) 20vw, 50vw" className="aspect-[4/3]" />
                <p className="p-3 text-center text-sm font-medium text-ink-2 transition-colors group-hover:text-orange-600 dark:group-hover:text-orange-400">{project.title}</p>
              </Panel>
            </button>
          </StaggerItem>
        ))}
      </Stagger>
      {open && <ProjectPopup project={open} onClose={() => setOpen(null)} />}
    </>
  );
}
