// Server-only: where uploaded files live (default <app folder>/uploads; set UPLOAD_DIR to keep them outside the app
// folder on cPanel). Folders starting with "." inside it (.tmp, .drive-cache) are never served by /uploads.
import path from 'node:path';

// turbopackIgnore: runtime-only folders — the build must not bundle or trace them
export const UPLOAD_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'));
export const TMP_DIR = path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, '.tmp');
export const DRIVE_CACHE_DIR = path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, '.drive-cache');
