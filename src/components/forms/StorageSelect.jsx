'use client';
import Link from 'next/link';
import { FaGoogleDrive, FaServer } from 'react-icons/fa';
import { cn } from '@/lib/utils';

/**
 * "Save to: This website | Google Drive" switch for uploads (admin pages).
 *   const { target, setTarget, drive } = useUploadTarget();
 *   <StorageSelect target={target} onChange={setTarget} drive={drive} />
 */
export default function StorageSelect({ target, onChange, drive, disabled, className, compact = false }) {
  const options = [
    { value: 'local', label: compact ? 'Website' : 'This website', icon: FaServer },
    { value: 'drive', label: 'Google Drive', icon: FaGoogleDrive, off: !drive?.connected },
  ];
  return (
    <div className={cn('flex flex-wrap items-center gap-2 text-xs', className)}>
      <span className="font-medium text-body">Save to:</span>
      <div className="inline-flex rounded-lg border border-line/15 bg-canvas-2 p-0.5" role="radiogroup" aria-label="Where to save uploads">
        {options.map(({ value, label, icon: Icon, off }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={target === value}
            disabled={disabled || off}
            onClick={() => onChange(value)}
            title={off ? 'Connect Google Drive in Dashboard → Settings first' : undefined}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
              target === value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
            )}
          >
            <Icon aria-hidden className={value === 'drive' ? 'text-green-600 dark:text-green-400' : ''} /> {label}
          </button>
        ))}
      </div>
      {!drive?.loading && !drive?.connected && (
        <Link href="/dashboard/settings#google-drive" className="text-primary-600 hover:underline dark:text-primary-400">
          Connect Google Drive
        </Link>
      )}
    </div>
  );
}
