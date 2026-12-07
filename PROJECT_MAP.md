# Project Map — USACC Website

University of South Asia Computer Club site. Next.js 16 (App Router, Turbopack) · React 19 · motion (animations) · **JavaScript only (no TypeScript)** · Tailwind 3 · MongoDB/Mongoose · JWT cookie auth.

- Import alias: `@/*` → `src/*` (e.g. `@/lib/db`, `@/components/ui/Button`)
- Routes live in `app/`; everything else lives in `src/`
- Route files stay thin: `app/**/page.jsx` renders a view from `src/views/` (dashboard/login) or composes `src/components/ui/*` (public pages)
- **Light / dark mode everywhere:** never use fixed greys (`bg-white`, `text-gray-700`, `bg-neutral-900`…). Use the theme tokens from [tailwind.config.js](tailwind.config.js): `bg-canvas` (page), `bg-canvas-2`, `bg-surface` (cards), `bg-surface-2`, `text-ink` (headings), `text-ink-2`, `text-body`, `text-muted`, `text-subtle`, `text-faint`, `border-line/10` (hairlines; `bg-line/5` tints). Values live in [src/styles/globals.css](src/styles/globals.css) (`:root` = light, `.dark` = dark). Accent text: `text-orange-600 dark:text-orange-400`. Keep `text-white` only on brand gradients / photos.
- **Responsive:** phones (< md) get stacked cards instead of tables (`DataTable`), bottom-sheet dialogs (`Modal`), a full-screen menu (`Navbar`); wide screens widen containers (`2xl:max-w-screen-2xl`) and scale type up from 1920px
- **Hosting:** cPanel (Setup Node.js App / Passenger, startup file `server.js`) — step-by-step in [DEPLOY_CPANEL.md](DEPLOY_CPANEL.md)
- `npm run dev` · `npm run build` (= [scripts/build.js](scripts/build.js): `next build`; on servers with a memory cap (CloudLinux) a gentle webpack build, WebAssembly fallbacks only if native binaries can't load) · `npm run build:webpack` · `npm run lint` · `npm run pack:cpanel` (upload package) · `npm start` (= `node server.js`; refuses to start without a build) · `npm run build:low-memory` · `npm run seed` (demo accounts + starter content, safe to re-run; `-- --force` overwrites) · `npm run create-admin -- <email> <password> [name]`
- **Roles:** `admin` = teachers/faculty (dashboard, AdminProfile) · `student` (StudentProfile) · `alumni` (AlumniProfile, listed in the directory once approved)
- **Backend layers:** `app/api/**/route.js` (thin) → `src/server/controllers/` (HTTP) → `src/server/services/` (DB logic + input cleaning) → `src/models/` (Mongoose). Public pages call services directly.

## Where do I go to…

| Task | File(s) |
| --- | --- |
| Change club name, tagline | [src/config/site.js](src/config/site.js) (contact details + social links: Dashboard → Settings → Contact details) |
| Add or rename a menu link (navbar, footer, legal, dashboard sidebar) | [src/config/navigation.js](src/config/navigation.js) |
| Hide the Navbar/Footer on a route | `appOnlyRoutes` in [src/config/navigation.js](src/config/navigation.js) |
| Change brand colours / light & dark palettes | `primary` scale + tokens in [tailwind.config.js](tailwind.config.js); token values per theme in [src/styles/globals.css](src/styles/globals.css) |
| Theme switch (light / dark / system) | [src/components/layout/ThemeToggle.jsx](src/components/layout/ThemeToggle.jsx) + no-flash script in [app/layout.jsx](app/layout.jsx) |
| Site timezone, club registration on/off | Dashboard → **Settings** (`/dashboard/settings`); timezone helpers in [src/lib/timezone.js](src/lib/timezone.js) |
| Photo fields (link **or** upload) | `type: 'image'` in any `EntityForm` field list (`folder`: news / about / executives / alumni / profiles / general) → [src/components/forms/ImageField.jsx](src/components/forms/ImageField.jsx) (preview, paste link, upload button, drag & drop, browser-side shrink; `uploadImage(file, folder)` helper) → `POST /api/uploads` → [src/server/services/upload.service.js](src/server/services/upload.service.js) (WebP, saved in `UPLOAD_DIR`) → served by [app/uploads/[...path]/route.js](app/uploads/[...path]/route.js). Server cleaner type `image` (site path or http(s) link) in [src/server/validate.js](src/server/validate.js) |
| Google Drive storage | Dashboard → Settings → **Google Drive** ([src/views/dashboard/DriveSettings.jsx](src/views/dashboard/DriveSettings.jsx)): OAuth client ID + secret, Connect (scope `drive.file` — only files the site creates), refresh token encrypted in `Setting` key `googleDrive`; logic in [src/server/services/drive.service.js](src/server/services/drive.service.js). Uploads go to “SACC Website/Gallery|News|Other”. Every Drive file is registered in `DriveFile` and served at `/api/drive/file/<id>` (photos re-encoded + cached in `UPLOAD_DIR/.drive-cache`, videos streamed with Range); public pages play Drive videos in Google's player. Share links: [src/lib/drive-link.js](src/lib/drive-link.js) |
| Video uploads | [src/lib/media-upload.js](src/lib/media-upload.js) `uploadVideo` (5 MB chunks, retries) → `/api/media/uploads` → [src/server/services/media.service.js](src/server/services/media.service.js) (local: `UPLOAD_DIR/videos/…`, served with Range by `app/uploads/[...path]`; Drive: chunks relayed to a resumable upload). Max size `MAX_VIDEO_MB` (500) |
| SEO (titles, canonical URLs, link previews, structured data, robots.txt, sitemap) | Site-wide metadata in [app/layout.jsx](app/layout.jsx); preview image [app/opengraph-image.jsx](app/opengraph-image.jsx) (+ `twitter-image.jsx`); helpers + Organization schema in [src/lib/seo.js](src/lib/seo.js), `<JsonLd>` in [src/components/seo/JsonLd.jsx](src/components/seo/JsonLd.jsx) (home: Organization + WebSite, news: NewsArticle / Event, executives: Person); [app/robots.js](app/robots.js); [app/sitemap.js](app/sitemap.js); Search Console codes `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION` |
| Change the logo or favicon | `public/logo.png` (+ copies `app/icon.png`, `app/apple-icon.png`), `app/favicon.ico`; component [src/components/layout/Logo.jsx](src/components/layout/Logo.jsx) |
| Edit home page text, numbers, photos | [src/data/home.js](src/data/home.js) (static parts). **Upcoming/Recent Events, Activities & Achievements, Workshops & Seminars** and the committee come from MongoDB — manage them in Dashboard → News & Events / Executives |
| Edit Terms / Privacy / Cookie / Refund text | [src/data/legal.js](src/data/legal.js) (rendered by `LegalPage`) |
| Add / edit executives & committees | Dashboard → **Executives** (`/dashboard/executives`); data in MongoDB (`Executive` + `CommitteePosition`) via [src/server/services/executive.service.js](src/server/services/executive.service.js) |
| Committee types (Faculty Advisor, Student Executive, Advisory Council…) | Dashboard → Executives → **Manage types** → `Setting` key `committee` (`types: [{ value, label, heading, certificate }]`, built-ins + defaults in [src/config/committee.js](src/config/committee.js)); each type is a group on `/executives` in that order; `certificate` types get student executive certificates |
| Member ID / Alumni ID (`SACC-M-2026-0001`, `SACC-A-2024-0001`) | [src/server/services/club-id.service.js](src/server/services/club-id.service.js): given on approval (and to approved people missing one when the admin lists load), editable in Dashboard → Membership (application dialog) / Alumni (edit dialog; empty = next free ID); shown in Account → Profile, Account → Payments, the Club Members cards and exports |
| Add / edit news posts & events | Dashboard → **News & Events** (`/dashboard/news`); cover photos in `public/news/`; data in MongoDB (`Post`) via [src/server/services/news.service.js](src/server/services/news.service.js); body text format in [src/lib/news-format.js](src/lib/news-format.js). **Photos & videos** card ([src/components/forms/MediaEditor.jsx](src/components/forms/MediaEditor.jsx)): many photos + videos per post (`Post.media`), upload to this website or Google Drive, Google Drive share links, drag to reorder, captions, video thumbnails (automatic frame / pick a frame / upload / Google's); shown under the post by [src/components/news/PostMedia.jsx](src/components/news/PostMedia.jsx) |
| Add / change / hide gallery photos | Dashboard → **Gallery** (`/dashboard/gallery`): upload (re-encoded to WebP, stored in MongoDB — or **Save to: Google Drive**), **From Google Drive** (share links, 5 per request), **Arrange order** (drag with mouse or the grip handle on phones, arrows, move to start / end), **Add from News** (pick post covers / article images), change picture, caption, album, pin, hide, delete; data in `GalleryPhoto` via [src/server/services/gallery.service.js](src/server/services/gallery.service.js). Files in `public/gallery/` are imported automatically the first time; "Import from folder" syncs again (adds new files, brings back deleted folder photos whose file is still there, removes entries whose file is gone) ([src/lib/gallery.js](src/lib/gallery.js)) |
| Add / rename a news category | [src/data/news-categories.js](src/data/news-categories.js) ("Upcoming Events" is automatic: events not yet held) |
| Add / edit / approve alumni | Dashboard → **Alumni** (`/dashboard/alumni`); data in MongoDB (`AlumniProfile`) via [src/server/services/alumni.service.js](src/server/services/alumni.service.js) |
| Student executive certificates (PDF with QR code, signed by the year's top 3 faculty advisors) | Dashboard → **Certificates** (`/dashboard/certificates`): pick year + issue date, Issue / Issue all / Update / Revoke / Delete, upload advisor signatures, edit wording (`Setting` key `certificate`); logic in [src/server/services/certificate.service.js](src/server/services/certificate.service.js), PDF drawing + QR in [src/lib/certificate-pdf.js](src/lib/certificate-pdf.js); alumni find theirs in Account → **Certificates** (matched by login or student ID; not shown to club members); the PDF is private (admin / holder), the QR opens the public verify page `/certificates/<code>` |
| Event certificates (programming contests, seminars, workshops: participant / winner / speaker / guest / judge / volunteer / organizer) | Dashboard → **Event Certificates** (`/dashboard/event-certificates`): create an event, add one person or paste a list (`Name \| Institution / ID \| Detail`), signers (faculty from Executives with their signature, or typed names), wording per type, print all as one PDF, revoke / delete; types + default wording in [src/config/event-certificates.js](src/config/event-certificates.js); logic in [src/server/services/event-certificate.service.js](src/server/services/event-certificate.service.js); codes `SACC-E26-XXXXXX` verify on `/certificates/<code>` |
| Verify any certificate (universal page, linked in the footer) | `/certificates` → `verifyCertificate(code)` in [src/server/services/event-certificate.service.js](src/server/services/event-certificate.service.js) (executive + event certificates) |
| Student → alumni (executive conversion) | Dashboard → Executives → **Convert to Alumni** (older student requests: Dashboard → Alumni → *Requests*); logic in [src/server/services/alumni-request.service.js](src/server/services/alumni-request.service.js) |
| Edit the About page (mission, vision, numbers, journey) | Dashboard → **About Page** (`/dashboard/about`) → `Setting` key `about` via [src/server/services/settings.service.js](src/server/services/settings.service.js) (defaults there too) |
| Club members list (batch / gender filters, privacy rule) | Dashboard → **Membership → Club Members** tab (`?tab=members`) and Account → **Club Members** (approved student members) via [src/server/services/members.service.js](src/server/services/members.service.js) — male members never receive female members' phone / email / Facebook |
| Contact email, phones, address, map, social links, CSE department link | Dashboard → **Settings → Contact details** (`Setting` key `contact`, read with `getContactInfo()`; defaults from [src/config/site.js](src/config/site.js)). Used by /contact, the home page, the footer (via `app/layout.jsx` → `AppShell`), legal pages (`{{email}}` / `{{address}}` placeholders in `src/data/legal.js`) and email footers. Also toggles the committee contacts (top N student executives from Dashboard → Executives, `getClubContacts`) |
| Payment methods (bKash / Nagad / Rocket / Upay / cash / cheque / bank: on-off, account details, which purpose — joining fee, renewal, donation) | Dashboard → **Payment Methods** (`/dashboard/payment-methods`) → `Setting` key `payments`; kinds, payer fields and helpers (`methodsFor`, `methodLabel`, `missingTransferFields`) in [src/config/payment-methods.js](src/config/payment-methods.js); used by `JoinForm`, `PaymentsPanel`, `PaymentsManager` (+ `usePaymentMethods` hook, `PayTo` component) |
| Unfinished donations + reminder emails | "Continue to payment" in the Donate dialog saves a `draft` donation (Dashboard → Payments, status **Not completed**); if it's never paid the donor is emailed 30 min, 3 days and 7 days later (`DONATION_REMINDER_DELAYS` in [src/config/membership.js](src/config/membership.js), `sendDonationReminders` in [src/server/services/payment.service.js](src/server/services/payment.service.js), template `sendDonationReminder` in mail.service, on/off in Settings → Email). The link `/alumni?donate=<token>` reopens the payment step. Runs every 5 min from [instrumentation.js](instrumentation.js) → [src/server/jobs.js](src/server/jobs.js); on serverless hosts call `GET /api/cron/donation-reminders` with `Authorization: Bearer $CRON_SECRET` |
| Payments received (joining fees, renewals, alumni donations), renewal fee | Dashboard → **Payments** (`/dashboard/payments`); renewal fee per year in Membership → Registration settings (`renewFee`); logic in [src/server/services/payment.service.js](src/server/services/payment.service.js); members renew / alumni donate at Account → **Payments** |
| Membership period (join date, expiry, 1-year term, renew 1–3 years) | `joinedAt` / `expiresAt` on `MembershipApplication`, set on approval, extended by verified renewals; helpers in [src/lib/membership.js](src/lib/membership.js); admins edit the dates in the application dialog |
| Login math captcha | [src/lib/captcha.js](src/lib/captcha.js) (signed one-time token) → `GET /api/auth/captcha`, checked by `signIn` |
| CSV / Excel / PDF downloads | [src/lib/export.js](src/lib/export.js) + `ExportButtons` (club members, applications, payments) |
| Featured alumni slideshow | Dashboard → Alumni → ★ (`spotlight`), shown by [src/components/alumni/FeaturedAlumni.jsx](src/components/alumni/FeaturedAlumni.jsx) on `/alumni` (6 max; 3 cards per view on desktop, 2 on tablets, 1 on phones; moves one card every 4 s, swipe / arrows / dots) |
| Membership applications / registration open-closed, fee | Dashboard → **Membership** (`/dashboard/membership`); form options in [src/config/membership.js](src/config/membership.js); logic in [src/server/services/membership.service.js](src/server/services/membership.service.js) |
| Manage users & roles | Dashboard → **Users** (`/dashboard/users`) → [src/server/services/user.service.js](src/server/services/user.service.js) |
| Change profile fields for a role | [src/config/profiles.js](src/config/profiles.js) (drives both the API allowlist and the profile form) + the role's model in `src/models/` |
| Starter content / demo accounts | [scripts/seed.js](scripts/seed.js) reading [src/data/seed/](src/data/seed/); account emails & passwords from `SEED_*` in `.env` |
| Home page layout / sections | [src/components/home/](src/components/home/) |
| Global CSS | [src/styles/globals.css](src/styles/globals.css) |
| Site-wide `<head>`/metadata | [app/layout.jsx](app/layout.jsx) |
| Protect routes / CORS / login redirect | [proxy.js](proxy.js) (Next 16's replacement for middleware): `/dashboard` admins only, `/account` any signed-in user |
| Add a public page | `app/<route>/page.jsx` + link in `mainNav` + entry in [app/sitemap.js](app/sitemap.js) |
| Add a dashboard page | `app/dashboard/<route>/page.jsx` → view in `src/views/dashboard/` + link in `dashboardNav` |
| Add an API endpoint | `app/api/<name>/route.js` exporting `route(controller.fn, { roles: ['admin'] })` from [src/server/http.js](src/server/http.js); logic in a controller + service |
| Add a database collection | `src/models/<Name>.js` (use the `mongoose.models.X \|\| mongoose.model(...)` pattern) |
| Contact form behaviour | [src/components/forms/ContactForm.jsx](src/components/forms/ContactForm.jsx) → [app/api/contact/route.js](app/api/contact/route.js) |
| Email (SMTP host/port/user/pass/from, which emails are sent) | Dashboard → **Settings → Email**; stored in `Setting` key `email` (password AES-encrypted via [src/lib/secret-box.js](src/lib/secret-box.js)); templates + senders in [src/server/services/mail.service.js](src/server/services/mail.service.js) — join received/approved/rejected, contact auto-reply, club-inbox notices |
| Navbar avatar / account dropdown | [src/components/layout/UserMenu.jsx](src/components/layout/UserMenu.jsx) (fed by `GET /api/auth/session`) |
| Visitor tracking | `useVisitorLog` in [src/components/layout/AppShell.jsx](src/components/layout/AppShell.jsx) → [app/api/visitor/log/route.js](app/api/visitor/log/route.js) |
| Login / register / session | [src/server/controllers/auth.controller.js](src/server/controllers/auth.controller.js), [src/lib/session.js](src/lib/session.js), [src/lib/auth-guard.js](src/lib/auth-guard.js), [src/providers/AuthProvider.jsx](src/providers/AuthProvider.jsx) |
| Environment variables | [.env.example](.env.example) |

## Root files

| File | Purpose |
| --- | --- |
| `next.config.js` | Security headers; pins `turbopack.root` (project is nested inside another Next app's folder); images from any https host (pasted photo links) |
| `server.js` | cPanel / Passenger startup file (custom Next.js server on `PORT`); refuses to start without a complete build or with a build from another Next.js version (`.next/NEXT_VERSION`, written by `scripts/build.js`) — prints what to do. `next` (**16.2.12 — the last release whose native compiler runs on glibc 2.17; 16.3+ needs glibc 2.30, which CloudLinux 7/8 cPanel servers lack. Don't upgrade past 16.2.x while hosting there**), `react`, `react-dom` are pinned to exact versions in `package.json` so every server installs the same ones |
| `DEPLOY_CPANEL.md` | How to deploy, update, back up uploads, cron for reminders, SEO checklist |
| `scripts/build.js` | `npm run build`: Turbopack normally; on a per-process memory cap (CloudLinux) or `--low-memory`: webpack + low resources (`NEXT_LOW_RESOURCES=1` → one process, webpack memory optimizations in `next.config.js`, 1 GB heap); WebAssembly compiler + `--disable-wasm-trap-handler` only if the native SWC can't load; `@img/sharp-wasm32` if sharp can't load; writes `.next/NEXT_VERSION`; writes `.image-unoptimized` (→ `images.unoptimized`) when sharp can't load at all |
| `scripts/pack-cpanel.js` | `npm run pack:cpanel` → `deploy/usacc-cpanel.tar.gz` (source without node_modules / .next / .env / uploads); `-- --with-build` → `usacc-cpanel-built.tar.gz` incl. `.next` (build on Linux) |
| `.github/workflows/cpanel-package.yml` | GitHub Actions "cPanel package" (manual): builds on Linux with the given site URL → artifact `usacc-cpanel-built` for servers too small to build |
| `uploads/` | Uploaded images (git-ignored; set `UPLOAD_DIR` to keep them outside the app folder on cPanel) |
| `proxy.js` | CORS for `/api/*`; `/dashboard/*` admins only (others → `/account`), `/account/*` and `/alumni/<slug>` need a session (→ `/login?from=`); signed-in users skip `/login` & `/register` (→ `from` if safe, else their home) |
| `jsconfig.json` | `@/*` alias |
| `tailwind.config.js` / `postcss.config.js` | Tailwind setup; scans `app/` and `src/` |
| `eslint.config.mjs` | ESLint (next config) |
| `.env.example` | `NEXT_PUBLIC_SITE_URL`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `SMTP_*`, `CONTACT_NOTIFICATION_EMAIL`, `ALLOW_REGISTRATION`, `SEED_*` (demo accounts), `CRON_SECRET`, `UPLOAD_DIR`, `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION` (optional) |
| `instrumentation.js` | Runs once at server start (Node.js runtime) → `startJobs()` in `src/server/jobs.js` (donation reminders every 5 min) |
| `scripts/create-admin.js` | Creates/promotes/resets an admin (faculty) user |
| `scripts/seed.js` | `npm run seed`: 3 demo accounts (admin/student/alumni, from `SEED_*`) + test logins with full profiles (`test.student@usacc.edu.bd` / `TestStudent@123` — male member, `test.female@usacc.edu.bd` / `TestFemale@123` — female member, `test.alumni@usacc.edu.bd` / `TestAlumni@123`) + 20 SAMPLE approved club members (`src/data/seed/members.js`) + news, executives, alumni from `src/data/seed/` |
| `public/logo.png` | Club logo (270×251), served at `/logo.png`; used by `Logo` and the Open Graph image |
| `public/university-logo.png` | University of South Asia logo (170×172, transparent) — printed in the top-right corner of certificates |
| `public/gallery/` | Gallery photos — everything here shows on `/gallery` and the home page preview (newest 6) |
| `public/news/` | News post cover photos |
| `public/about/` | About page photos (`inauguration-2024.jpg`) |
| `public/projects/` | Home page "Project Showcase" photos (one per project, set in `projects` in `src/data/home.js`) |
| `public/executives/` | Committee photos, one per person (`<slug>.jpg`, 600×600) |
| `AGENTS.md` / `CLAUDE.md` | Agent instructions (the Next.js block in AGENTS.md is auto-regenerated by `next dev`) |

## `app/` — routes

### Shell & special files
| File | Purpose |
| --- | --- |
| `app/layout.jsx` | Root layout: metadata, theme no-flash script, reads the `site` setting (timezone) per request (`dynamic = 'force-dynamic'`), wraps everything in `AppShell` |
| `app/loading.jsx` | Global loading UI |
| `app/not-found.jsx` | 404 page |
| `app/robots.js` | robots.txt (private areas, `/api/`, members-only alumni profiles, single certificates and donation links blocked; gallery images + `/uploads/` allowed) |
| `app/sitemap.js` | sitemap.xml (nav pages, /certificates, every published news post with its cover image, every executive profile) |
| `app/opengraph-image.jsx` · `app/twitter-image.jsx` | 1200×630 link-preview image (logo, club name, slogan) for pages without their own photo |
| `app/uploads/[...path]/route.js` | Serves uploaded images from `UPLOAD_DIR` (immutable cache, images only, no path tricks) |
| `app/error.jsx` | Error page (e.g. database unreachable) |
| `app/favicon.ico`, `app/icon.png`, `app/apple-icon.png` | Browser-tab / bookmark / iOS icons (Next serves these automatically) |

### Public pages
Executives, Alumni, News and the home page's committee are read from MongoDB on every request (`dynamic = 'force-dynamic'`).

| Route | File |
| --- | --- |
| `/` | `app/page.jsx`: dark designed home page (sections in `src/components/home/`, content in `src/data/home.js`, committee from DB) |
| `/about` | `app/about/page.jsx`: About page — mission/vision cards, "How it all started" (inauguration 9 March 2024, photo in `public/about/`), count-up numbers, alternating "Our Journey" timeline (an entry with a link — site path or https — is a clickable card), join CTA (content from `Setting` `about`) |
| `/join` | `app/join/page.jsx`: club membership application via `JoinForm` (open/closed banner, fee + payment number with copy, photo upload, soft skills; no university email) → saved as **draft** |
| `/executives` (`?year=2025`) | `app/executives/page.jsx`: year tabs, Faculty Advisors + Student Executives cards (defaults to newest year) |
| `/executives/[slug]` (`?year=` sets breadcrumb) | `app/executives/[slug]/page.jsx`: profile, all positions held across years, stats; unknown slug → 404 |
| `/alumni` | `app/alumni/page.jsx`: Alumni Directory (search, filters, sort) via `AlumniDirectory`; header button by visitor (signed out: **Apply for Alumni Membership** → `/register?type=alumni`; alumni: update profile; admin: manage) + **Donate** button for every visitor (`DonateButton`: details + amount → payment method from Payment Methods → pending donation in Dashboard → Payments) + "Join the alumni network" section (3 steps) for signed-out visitors; each card opens the profile and shows social links (everyone) + shared email / phone / WhatsApp (signed-in visitors only — contact is not even sent to signed-out browsers) |
| `/alumni/[slug]` | `app/alumni/[slug]/page.jsx`: alumni profile — header (job, batch, shift, class of, location, mentor badge, links, email if shown), About, Message to students, Experience timeline, Education, Achievements, Quick facts, Skills, mentoring CTA, More alumni; approved entries only (student ID never shown); **members only** — signed-out visitors go to `/login?from=…` and return here after signing in / signing up |
| `/news` | `app/news/page.jsx`: dark News & Events list (featured post, category chips, type filter, search, load more) via `NewsDirectory`; `?category=<key>` preselects a category |
| `/news/[slug]` | `app/news/[slug]/page.jsx`: `ArticleView` (blog layout) or `EventView` (details sidebar, guests, seats) by post `type`, plus related posts; unknown slug → 404 |
| `/gallery` | `app/gallery/page.jsx`: masonry Photo Gallery with album chips + lightbox via `GalleryGrid`; photos from MongoDB (Dashboard → Gallery), pinned first then newest |
| `/certificates` (`?code=` → redirect) · `/certificates/[code]` | `app/certificates/**`: universal verification (footer link "Verify Certificate") — executive committee and event certificates by ID: genuine / revoked, recipient, type, event, signers; event PDFs offered when the event allows it (executive PDFs stay private); `[code]` is noindex |
| `/contact` | `app/contact/page.jsx` (uses `ContactForm`): address, fixed phones, **Club executives** card (current President / Vice President with call + WhatsApp, live from the committee), email, map |
| `/legal/termsofuse` · `/appprivacypolicy` · `/cookiepolicy` · `/refundpolicy` | `app/legal/*/page.jsx` → `LegalPage docKey=…` (tabs between documents, sticky contents list, numbered sections; text in `src/data/legal.js`) |

### Auth & accounts
| Route | File | View |
| --- | --- | --- |
| `/login` | `app/login/page.jsx` | `src/views/LoginView.jsx` (all roles; redirects by role) |
| `/register` | `app/register/page.jsx` | `src/views/RegisterView.jsx` (**Alumni** — student ID + batch required — or **Faculty** sign-up, `?type=faculty` preselects; account starts `pending`, "waiting for approval" screen; students are sent to `/join`) |
| `/account` | `app/account/page.jsx` (layout `AccountShell`) | `ProfileForm` — own account + role profile |
| `/account/security` | `app/account/security/page.jsx` | `PasswordForm` |
| `/account/members` | `app/account/members/page.jsx` | `MembersDirectory` — approved club members (students who are approved members only) |
| `/account/payments` | `app/account/payments/page.jsx` | `PaymentsPanel` — tab **Payments** for students (membership status, renew 1–3 years, history) / **Donate** for alumni (donation form + history) |
| `/account/certificates` | `app/account/certificates/page.jsx` | own executive committee certificates (View / Download PDF / verify page) — alumni only (students are redirected to `/account`) |
| `/account/alumni` | `app/account/alumni/page.jsx` | redirects to `/account` (the student "Become Alumni" request was removed) |

### Admin dashboard (role `admin`)
| Route | File | View |
| --- | --- | --- |
| `/dashboard/*` layout | `app/dashboard/layout.jsx` | `DashboardShell` (noindex, admins only) |
| `/dashboard` | `app/dashboard/page.jsx` | `src/views/dashboard/DashboardHome.jsx` (counts from `/api/stats`) |
| `/dashboard/news` · `/new` · `/[id]` | `app/dashboard/news/**` | `NewsManager.jsx`, `NewsEditor.jsx` |
| `/dashboard/executives` | `app/dashboard/executives/page.jsx` | `ExecutivesManager.jsx` (committee per year + people with type, ID, batch, department, shift; missing details flagged; **Convert to Alumni** per student / "Alumni ✓") |
| `/dashboard/certificates` | `app/dashboard/certificates/page.jsx` | `CertificatesManager.jsx` (year + issue date, signers with signature upload + Edit signers (pick 1–4 people, order, role; default top 3 advisors), student executives with Issue / PDF / Update / Revoke / Delete, Issue all, Download all (one PDF), Update all issued, Edit wording) |
| `/dashboard/event-certificates` · `/[id]` | `app/dashboard/event-certificates/**` | `EventCertificatesManager.jsx` (events + counts, new event) · `EventCertificateBoard.jsx` (add one / paste list, signers, wording per type, print all / per type, edit / revoke / delete, copy verify link) |
| `/dashboard/alumni` | `app/dashboard/alumni/page.jsx` | `AlumniManager.jsx` (approve / hide / edit every profile field, link to the public profile; *Requests to become alumni* panel with Approve / Reject + note; "hidden by alumnus" badge) |
| `/dashboard/membership` (`?tab=members`) | `app/dashboard/membership/page.jsx` | `MembershipTabs.jsx` → *Applications* (`MembershipManager.jsx`) / *Club Members* (`MembersDirectory`, admins see every detail); `MembershipManager.jsx` (review drafts → approve/reject, photo, admin note, CSV export, registration settings) |
| `/dashboard/payments` | `app/dashboard/payments/page.jsx` | `PaymentsManager.jsx` (totals by type, pending checks, mark received / reject → renewals extend the membership, record cash payments, CSV / Excel / PDF) |
| `/dashboard/payment-methods` | `app/dashboard/payment-methods/page.jsx` | `PaymentMethodsManager.jsx` (add from presets, on/off switch, purposes per method, reorder, edit account details, live summary per purpose) |
| `/dashboard/gallery` | `app/dashboard/gallery/page.jsx` | `GalleryManager.jsx` (upload with in-browser shrinking, Add from News picker, change picture, edit / pin / hide / delete, serial numbers + drag-and-drop **Arrange order**, import folder) |
| `/dashboard/members` | `app/dashboard/members/page.jsx` | redirects to `/dashboard/membership?tab=members` |
| `/dashboard/about` | `app/dashboard/about/page.jsx` | `AboutEditor.jsx` (text + numbers + timeline with `ListEditor`; timeline rows: year, title, description, link) |
| `/dashboard/users` (`?status=pending`) | `app/dashboard/users/page.jsx` | `UsersManager.jsx` (roles, status, passwords; "waiting for approval" banner, sign-up details and one-click **Approve** → email) |
| `/dashboard/login-history` | `app/dashboard/login-history/page.jsx` | `AuditLogs.jsx` → `LoginHistory` (every sign-in attempt, filters, `?search=`) |
| `/dashboard/activity` | `app/dashboard/activity/page.jsx` | `AuditLogs.jsx` → `UserActivity` (every change by signed-in users, `?user=<id>`) |
| `/dashboard/settings` | `app/dashboard/settings/page.jsx` | `SettingsView.jsx` (contact details, timezone with live clock, registration on/off switch + fee & numbers, email/SMTP + test send, appearance) |
| `/dashboard/profile` | `app/dashboard/profile/page.jsx` | `ProfileForm` + `PasswordForm` (faculty profile) |
| `/dashboard/traffic` | `app/dashboard/traffic/page.jsx` | `src/views/dashboard/TrafficAnalytics.jsx` |
| `/dashboard/contact-messages` | `app/dashboard/contact-messages/page.jsx` | `src/views/dashboard/ContactMessages.jsx` |

### API (`app/api/**/route.js`)
| Endpoint | Methods | Access | Notes |
| --- | --- | --- | --- |
| `/api/auth/captcha` | GET | public | `{ question, token }` math captcha for /login (one use, 10 min) |
| `/api/auth/sign-in` | POST | public | Needs `captchaToken` + `captchaAnswer`; rate-limited per IP; any role; pending accounts get "Your club membership / alumni membership / faculty account is not approved yet…" (after the password check; shown as an amber notice on /login), suspended blocked; sets `token` cookie; returns `redirectTo` |
| `/api/auth/register` | POST | public | `{ type: alumni\|faculty, name, email, phone, password, profile }` → `pending` account (role comes from `type` only; faculty → admin), emails the user + club inbox, no session (off when `ALLOW_REGISTRATION=false`); rate-limited |
| `/api/auth/me` | GET | signed in | Current user + role profile (from DB) |
| `/api/auth/session` | GET | public | `{ name, email, role, photo, home }` or `null` (Navbar avatar; never 401) |
| `/api/auth/logout` | POST | any | Clears cookie |
| `/api/auth/password` | PUT | signed in | `{ currentPassword, newPassword }` |
| `/api/profile` | GET, PUT | signed in | Own account (`name`, `phone`) + `profile` fields for the role |
| `/api/users` · `/api/users/[id]` | GET, POST · GET, PATCH, DELETE | admin | User management (cannot demote/delete yourself) |
| `/api/news` · `/api/news/[id]` | GET (public), POST · GET (id or slug), PATCH, DELETE | public read / admin write | `?all=1` (admin) includes drafts; body via `bodyText`, guests via `event.guestsText` |
| `/api/executives` · `/api/executives/[id]` | GET (public), POST · GET (slug), PATCH, DELETE | public read / admin write | `?year=` committee; `?all=1` (admin) people with stats |
| `/api/committee` · `/api/committee/[id]` | GET, POST · PATCH, DELETE | public read / admin write | Committee positions (`executive`, `year`, `type`, `role`, `order`) |
| `/api/alumni` · `/api/alumni/[id]` | GET (public), POST · PATCH, DELETE | public read / admin write | Public = approved and not hidden by the alumnus; `?all=1` (admin) everything |
| `/api/alumni-requests` · `/[id]` | GET · PATCH | admin | Requests sent before the student form was removed: list · `{ status: approved\|rejected, adminNote }` (approve = role → alumni + AlumniProfile; email) |
| `/api/executives/[id]/signature` | GET, PUT (multipart `signature`, PNG / JPG ≤ 1 MB), DELETE | admin | Faculty advisor's signature image for certificates |
| `/api/certificates/print` | GET (`?year=`, `?download=1`) | admin | Every issued (not revoked) executive certificate of a year in one PDF, committee order |
| `/api/certificates/signers` | PUT | admin | Who signs a year's certificates `{ year, signers: [{ executive, role? }] }` (1–4; empty → default top 3 advisors) |
| `/api/certificates` · `/[id]` | GET (`?year=`), POST · PATCH, DELETE | admin | Board for a year (signers, student executives + certificates, wording) / issue `{ year, executives?, issuedOn?, refresh? }` · `{ revoked, issuedOn }` |
| `/api/certificates/pdf/[code]` | GET | admin or the holder | Certificate PDF (`?download=1` = attachment); 403 for anyone else, 410 when revoked |
| `/api/certificates/mine` | GET | signed in | Own valid certificates |
| `/api/certificate-events` · `/[id]` | GET, POST · GET, PATCH, DELETE | admin | Certificate events (list with counts + signer options) / board (event, certificates, wording per type); PATCH `{ title, date, endDate, venue, organizer, issuedOn, publicPdf, signers, wording }`; DELETE removes its certificates |
| `/api/certificate-events/[id]/recipients` · `/[id]/pdf` | POST · GET | admin | `{ type, recipients: [{ name, institution?, email?, detail? }] }` (≤ 500, same name + type skipped) · every valid certificate in one PDF (`?type=`, `?download=1`) |
| `/api/event-certificates/[id]` · `/pdf/[code]` | PATCH, DELETE · GET | admin · public when the event allows (rate-limited) | Edit `{ name, institution, email, detail, type, revoked }` / delete · one event certificate PDF |
| `/api/executives/[id]/alumni` | POST | admin | `{ graduationYear?, jobTitle?, company?, hideProfile? }` → creates / links the person's alumni entry (photo, links, latest position as badge; linked student login becomes alumni) |
| `/api/gallery` · `/[id]` · `/[id]/image` · `/order` | GET (public; `?all=1` admin), POST (multipart) · PATCH, DELETE · PUT (multipart) · POST | public read / admin write | Gallery photos: upload one photo per request (≤10 MB, re-encoded), edit `{ caption, album, featured, hidden, serial }` (serial = move to that position, others renumbered), change picture · `{ ids }` → serial numbers 1…n in that order |
| `/api/uploads` | POST | signed in (rate-limited 60/h) | multipart `{ file, folder?, target? }` → `{ url, width, height, size, provider }`; admins any folder (and `target: 'drive'`), members only `profiles` |
| `/api/media/uploads` · `/[id]` · `/[id]/complete` | POST · POST, DELETE · POST | admin | Chunked video upload: start `{ name, size, type, target }` → `{ id, chunkSize }`; piece (multipart `offset`, `chunk`) → `{ received }`; cancel; finish → `{ url, provider, driveId? }` |
| `/api/drive` · `/connect` · `/callback` · `/link` · `/thumbnail` · `/file/[id]` | GET (`?check=1`), PUT, DELETE · GET · GET · POST · POST · GET | admin (file: public) | Drive status / save client ID+secret / disconnect · OAuth start · OAuth return · `{ url, kind? }` add a share link · `{ id, target? }` Google's video picture → stored photo · registered Drive file (photo cached, video streamed) |
| `/api/gallery/drive` | POST | admin | `{ links, album?, caption? }` → gallery photos from Google Drive share links |
| `/api/gallery/image/[id]/[v]` | GET | public | Stored image bytes (WebP, cached forever — the version changes when the picture is replaced) |
| `/api/gallery/news` · `/api/gallery/import-folder` | GET, POST · POST | admin | News images to pick / add `{ items: [{ postId, src }], album? }` (only images that belong to the post) · import new files from `public/gallery` |
| `/api/payments` · `/[id]` | GET, POST · PATCH, DELETE | admin | All payments + stats (`?type`, `status`, `search`, `application`) / record a renewal or donation · `{ status, adminNote }` (verified renewal extends `expiresAt`; un-verify / delete takes it back) |
| `/api/payments/donate/start` · `/api/payments/donate` | POST · POST | public (rate-limited per IP) | Donate dialog: step 1 `{ name, email, phone, batch?, amount, note?, token? }` → `draft` donation `{ token, reference }` · step 2 `{ ...same, token, method, paidFrom?, transactionId? }` → pending (linked to the account only when signed in) |
| `/api/payments/[id]/remind` | POST | admin | Email the donor of an unfinished donation now |
| `/api/cron/donation-reminders` | GET | `Authorization: Bearer $CRON_SECRET` | Sends the due donation reminders (for serverless hosts) |
| `/api/payments/mine` | GET, POST | signed in | Own membership period + payments + how to pay · `{ type: renewal, years }` (approved students) or `{ type: donation, amount }` (alumni) → pending |
| `/api/members` | GET | admin or approved student member | `{ members, batches, stats, viewer }`; female members' contact details removed for male viewers |
| `/api/membership` | POST · GET | public (multipart, rate-limited 20/15 min per IP) · admin | Submit application (status `draft`; 403 when registration closed; 409 duplicate student ID) · list |
| `/api/membership/[id]` · `/[id]/photo` | PATCH, DELETE · GET | admin | Review `{ status, adminNote }` / delete · applicant photo (never public) |
| `/api/settings/[key]` | GET · PUT | public · admin | `site` (timezone), `certificate` (wording), `payments` (payment methods), `contact` (validated: email, phones, http(s) links only, Google Maps embeds only — a pasted `<iframe>` is reduced to its src), `about` and `membership` settings; `email` is admin-only for reading too (password never returned) |
| `/api/settings/email/test` | POST | admin | `{ to }` — sends a test email with the saved SMTP settings |
| `/api/logs/logins` · `/api/logs/activity` | GET | admin | Login history / user activity + stats (filters: result, action, entity, role, search, days, user) |
| `/api/stats` | GET | admin | Dashboard counters (incl. membership applications by status) |
| `/api/contact` | POST | public | Dedupe (10 min) → save `ContactMessage` → email notification |
| `/api/contact` | GET | admin | List messages (filterable, max 500) |
| `/api/contact/[id]` | PATCH, DELETE | admin | Update `status` / delete |
| `/api/visitor/log` | POST | public | Records a `VisitorLog` (source, country, path) |
| `/api/visitor/summary` | GET | public | Today / total / online counts (footer) |
| `/api/visitor/stats` | GET | admin | Full analytics for the Traffic page |

## `src/` — shared code

### `src/config/`
- `site.js` — `siteConfig` (name, shortName `SACC`, tagline, slogan — in the home page meta title, description, url, default contact + social)
- `navigation.js` — `mainNav`, `footerNav` (main menu minus Gallery / Join Us, plus Verify Certificate), `legalNav`, `dashboardNav` (with react-icons; sections Overview · Content · Certificates · People · Security · Inbox · System; `external: true` opens in a new tab), `accountNav`, `appOnlyRoutes`
- `profiles.js` — `ROLE_LABELS`, `PROFILE_CONFIG` (fields per role, incl. headings), `LINK_FIELDS`, `EXPERIENCE_COLUMNS`, `EDUCATION_COLUMNS`, `SHIFT_SELECT`, `formField(name, field)` (config → EntityForm field), `profileFieldTypes(role)`
- `socialLinks.js` — `SOCIAL_LINKS` (key, label, icon) for every profile link type, in display order
- `payment-methods.js` — `PAYMENT_KINDS` (mobile, bank, cheque, cash, other: payer fields), `PAYMENT_PURPOSES`, `DEFAULT_PAYMENT_METHODS`, `methodsFor`, `methodLabel`, `isUsable`, `missingTransferFields`, `accountLine`
- `event-certificates.js` — `EVENT_CERT_TYPES` (label, default title / text, detail field), `parseRecipientLines`, limits
- `membership.js` — `TSHIRT_SIZES`, `BLOOD_GROUPS`, `GENDER_OPTIONS`, `SHIFT_OPTIONS`, `SOFT_SKILLS`, `APPLICATION_STATUSES`, photo limits

### `src/components/ui/` — generic building blocks (all default exports)
`Skeleton` + `SkeletonText`, `LoadingLabel` (loading placeholders) · `SocialLinks` (icon row for a profile's `links`; `exclude`) · `DarkPageHeader` (page banner for every public page: breadcrumbs, title + orange accent, children; theme-aware) · `Alert` (`success\|error\|info\|warning`) · `Badge` · `Button` · `Card` (`className="p-0"` = no padding) · `ConfirmDialog` · `Container` · `EmptyState` · `Modal` (`size` `md\|lg`; bottom sheet on phones) · `Spinner`

### `src/components/forms/`
- `FormField.jsx` — named exports `Input`, `Textarea`, `Select`
- `EntityForm.jsx` — renders a form from a field list (dotted names like `links.github`; types incl. `lines` and `rows` → `ListEditor`); named `getPath`, `setPath`
- `ListEditor.jsx` — add / reorder / remove rows of small records (About stats & timeline)
- `ImageField.jsx` — photo field: link or upload (button / drag & drop), preview, remove; named `uploadImage(file, folder)`
- `ContactForm.jsx` — public contact form → `POST /api/contact`

### `src/components/layout/`
- `AppShell.jsx` — client; public routes get Navbar + Footer + visitor logging, `appOnlyRoutes` get `AuthProvider` instead
- `Navbar.jsx` — sticky header: links, theme toggle, Sign in (visitors) or `UserMenu` avatar (signed in), **Join Us** button; full-screen menu on phones/tablets
- `UserMenu.jsx` — avatar (photo or initials) + dropdown: Dashboard & My profile (admin) / My account & Change password, Log out; named `Avatar`, `userMenuLinks`
- `Footer.jsx`
- `NavigationProgress.jsx` — client; top progress bar while a link click navigates
- `ThemeToggle.jsx` — light → dark → system (`variant` `icon` | `row`); stored in `localStorage('theme')`
- `Logo.jsx` — logo image + short name (`showText` prop); the single source for every logo on the site
- `LegalPage.jsx` — template for `/legal/*` pages (`docKey` → `legalDocs` in `src/data/legal.js`)

### `src/components/dashboard/`
`DashboardShell` (layout + admin check; theme toggle in the mobile bar) · `Sidebar` (reads `dashboardNav`; theme row) · `CrudModal` (add/edit/delete dialog over `EntityForm`; `fields` can be a function of the values) · `PageTitle` · `StatCard` + named `StatGrid` (2 per row on phones) · `DataTable` (cards on phones, table from md) · `FilterBar` · `Pagination` · `BarList`

### `src/components/home/` (home page only, dark theme, uses `motion`)
- `Hero.jsx` — client; headline + animated logo orbit
- `Sections.jsx` — About (count-up stats), What We Do, Tech + Projects, Events (DB: upcoming, else recent), Achievements (DB: category counts + latest photos), Workshops (DB: latest `workshops-seminars`), Executives (DB), Faculty/Alumni/Gallery, Explore CSE/Join/Contact
- `ui.jsx` — `HomeSection`, `HomeHeading`, `HomeButton`, `Panel`, `IconBadge`, `DateBadge`, `CoverImage`
- `motion.jsx` — client; `MotionRoot` (respects reduced motion), `Reveal`, `Stagger`/`StaggerItem`, `Counter`

### `src/components/executives/`
- `ExecutiveCard.jsx` — committee card (links to profile) + `initials()` helper
- `YearTabs.jsx` — client; year switcher with sliding pill (links to `/executives?year=`)
- `RoleIcon.jsx` — picks a react-icon from the role title (President → crown, Treasurer → coins, …)

### `src/components/alumni/`
- `AlumniDirectory.jsx` — client; takes `alumni` prop; search, Filters (batch/company/position/featured), sort, animated card grid; named `AlumniCard` (whole card links to `/alumni/<slug>`, also used for "More alumni")

### `src/components/auth/` & `src/components/account/`
- `AuthCard.jsx` — dark card + `AuthInput`, `AuthButton`, `AuthError` for `/login` & `/register`
- `AccountShell.jsx` — client; `/account` layout (banner, tabs, logout)
- `ProfileForm.jsx` — own account + role profile (fields from `src/config/profiles.js`) → `PUT /api/profile`
- `PasswordForm.jsx` — `PUT /api/auth/password`

### `src/components/loading/`
- `PageSkeletons.jsx` — `HomeSkeleton`, `CardGridSkeleton`, `PeopleGridSkeleton`, `DirectorySkeleton`, `ProfileSkeleton`, `PostSkeleton`, `ContentSkeleton`, `DashboardSkeleton`, `TableRowsSkeleton`, `FormSkeleton` (used by `app/**/loading.jsx` and dashboard components)

### `src/components/join/`
- `JoinForm.jsx` — client; dark membership application form (incl. gender, password) → `POST /api/membership` (multipart); success screen

### `src/components/members/`
- `MembersDirectory.jsx` — client; stats, batch select, gender toggle, search, member cards (call / WhatsApp / email / Facebook, or "Contact details are private")

### `src/components/payments/`
- `DonateButton.jsx` — client; Donate button + 2-step dialog (name, email, phone, batch, amount presets, message → saved as an unfinished donation → method, payer fields) → `POST /api/payments/donate`; thank-you screen with reference; `resume` (from `/alumni?donate=<token>`) opens the payment step; the browser remembers its unfinished donation (`localStorage`)
- `PayTo.jsx` — client; "Pay with …" box for one method (account with copy button, account type / name, bank, amount, instructions); named `CopyText`, `KIND_ICONS`

### `src/components/gallery/`
- `GalleryGrid.jsx` — client; album chips, masonry grid, full-screen lightbox (arrows, swipe, Esc)

### `src/components/news/`
- `NewsDirectory.jsx` — client; featured post, category chips with counts (synced to `?category=`), type select, search, load more
- `NewsCard.jsx` — post card + named `CategoryBadge`, `StatusBadge`
- `ArticleView.jsx`, `EventView.jsx` — detail layouts
- `RichText.jsx` — renders body blocks (p, h2, h3, ul, ol, quote, code, table, image) with inline `**bold**`, `*italic*`, `` `code` ``, `[link](url)`
- `CodeBlock.jsx`, `ShareButton.jsx` — client; copy-to-clipboard / native share

### `src/data/`
- `news-categories.js` — `newsCategories` (key, label, icon), `UPCOMING`, `categoryLabel(key)`
- `legal.js` — `legalDocs` (Terms of Use, Privacy, Cookie, Refund: title, summary, lastUpdated, sections) and `LEGAL_ORDER`
- `home.js` — all home page content (sample data) + `unsplash(id, width)` image helper; remote images allowed from `images.unsplash.com` in `next.config.js`
- `seed/` — starter content for `npm run seed` only (the site reads MongoDB): `news.js` (31 real posts from the University and SACC Facebook pages, documents the post + body-block shape), `executives.js` (real 2024, 2025 and 2026 committees — 55 people, each listed once with one photo in `public/executives/`), `alumni.js` (sample alumni), `members.js` (20 sample approved club members, two linked to test logins)

### `src/views/` — full page bodies (client components)
- `LoginView.jsx`, `RegisterView.jsx`
- `dashboard/DashboardHome.jsx`, `TrafficAnalytics.jsx`, `ContactMessages.jsx`, `NewsManager.jsx`, `NewsEditor.jsx`, `ExecutivesManager.jsx`, `AlumniManager.jsx`, `UsersManager.jsx`, `MembershipManager.jsx` (batch + gender filters, set gender), `AboutEditor.jsx`, `SettingsView.jsx`, `GalleryManager.jsx`

### `src/hooks/`
- `useAuth.js` — `{ user, profile, loading, signIn, register, logOut, refresh, setUser, setProfile }` from `AuthProvider`
- `useApi.js` — `useApi(url, { select })` → `{ data, setData, loading, error, reload }`; admin GET, redirects to `/login` on 401/403
- `usePaymentMethods.js` — `{ methods, loading, label(key), refresh }` from `GET /api/settings/payments` (cached per page)
- `usePagination.js` — client-side `{ page, setPage, pageCount, pageItems }`

### `src/providers/`
- `AuthProvider.jsx` — `AuthContext`; restores the session + profile via `/api/auth/me` (mounted on `appOnlyRoutes`); `register` does not sign in (accounts start pending)

### `src/server/` — backend (server-only)
| File | Purpose |
| --- | --- |
| `http.js` | `route(handler, { roles?, auth? })` wrapper (session → status & role re-read from the DB on every request, so pending / suspended / demoted accounts lose access immediately; role check, `connectDB`, error → JSON), `ok`, `created`, `fail`, `readJson`, `HttpError` |
| `validate.js` | `clean(input, fieldTypes)` (links: http(s) / valid email only — `javascript:` and `#` are dropped) (types: text, longtext, url, number, boolean, list, lines, links, shift, experience, education), `str`, `list`, `lines`, `rows`, `links`, `assertId`, `notFound`, `makeSlug`, `toPlain` |
| `controllers/auth.controller.js` | `signIn`, `register`, `me`, `logout`, `changePassword` |
| `controllers/profile.controller.js` | `show`, `update` (own profile) |
| `controllers/user.controller.js` | admin `list`, `create`, `show`, `update`, `remove` |
| `controllers/news.controller.js` | `list`, `show`, `create`, `update`, `remove` |
| `controllers/executive.controller.js` | people `listPeople`, `showPerson`, `createPerson`, `updatePerson`, `removePerson`; positions `listPositions`, `createPosition`, `updatePosition`, `removePosition` |
| `controllers/alumni.controller.js` | `list`, `create`, `update`, `remove` |
| `controllers/membership.controller.js` | `submit` (public multipart), `list`, `review`, `remove`, `photo` |
| `controllers/settings.controller.js` | `show`, `update` (`about`, `membership`, `email`), `testEmail` |
| `controllers/stats.controller.js` | `overview` (dashboard counts) |
| `services/user.service.js` | Users + role profiles: `authenticate`, `createUser`, `updateUser`, `deleteUser`, `listUsers`, `getProfile`, `updateProfile`, `updateOwnAccount`, `changePassword`, `toPublicUser`, `activateUser` (pending → active; approves an alumni's directory entry with it); `listUsers` adds `signup` details to pending accounts |
| `services/news.service.js` | `getPublishedPosts`, `getPostBySlug`, `getRelatedPosts`, `getHomeFeed` (cached per request: upcoming / recent events, workshops, achievement photos, category counts) (public); `listPosts`, `getPostById`, `createPost`, `updatePost`, `deletePost`, `countPosts` |
| `services/executive.service.js` | `getYears`, `getLatestYear`, `getClubContacts(limit=2)` (top student executives of the newest committee incl. phone), `getCommittee(year)`, `getPerson(slug)`, `getPositionsFor(id)`, `getSitemapPeople()` (public); people & position CRUD |
| `services/settings.service.js` | `DEFAULTS` (`site`, `contact`, `about`, `membership`, `email`), `PRIVATE_KEYS`, `getContactInfo()`, `getSetting(key)` (stored value merged over defaults), `updateSetting(key, input)` |
| `services/mail.service.js` | `getMailConfig`, `getMailSettingsForAdmin`, `sendMembershipReceived/Approved/Rejected/AdminNotice`, `sendContactAutoReply`, `sendContactAdminNotice`, `sendAccountReceived/Approved/AdminNotice`, `sendAlumniRequestDecision`, `sendTestEmail` (never throw; respect the notify toggles) |
| `services/membership.service.js` | `submitApplication(formData)` (validation, image sniffing, duplicate check), `listApplications`, `reviewApplication`, `getPhoto`, `deleteApplication`, `countApplications` |
| `services/audit.service.js` | `recordLogin`, `recordActivity`, `describeChange` (method + path → sentence), `listLogins`, `listActivity`, `loginStats`, `activityStats` |
| `controllers/logs.controller.js` | `logins`, `activity` (admin) |
| `services/gallery.service.js` | `getGalleryPhotos` (public, cached per request; first call imports the folder if the collection is empty), `getImage`, `listPhotos`, `albumNames`, `uploadPhoto`, `replaceImage`, `updatePhoto`, `deletePhoto`, `newsImages`, `addFromNews`, `importFolder`, `countPhotos` |
| `controllers/gallery.controller.js` | `list`, `upload`, `update`, `replace`, `remove`, `image`, `newsImages`, `addFromNews`, `importFolder` |
| `services/members.service.js` | `viewerFor(session)` (admin / approved member + gender), `listMembers(filters, viewer)` — applies the privacy rule |
| `controllers/members.controller.js` | `list` |
| `services/alumni-request.service.js` | `listRequests`, `countPendingRequests`, `reviewRequest` (approve converts the account), `convertExecutive`, `alumniIdsForExecutives` — one person = one AlumniProfile (matches by account or student ID, fills only empty fields) |
| `controllers/alumni-request.controller.js` | `list`, `review`, `convertExecutive` |
| `services/certificate.service.js` | `getBoard(year)`, `issueCertificates` (one per person per year; signers = the year's chosen signers (`CertificateSigners`, 1–4) or by default the top 3 advisors by order, fewer if fewer), `saveSigners`, `updateCertificate`, `deleteCertificate`, `setSignature` / `removeSignature` / `getSignature`, `getCertificateByCode`, `getCertificatesForUser(userId)` (executive records linked to the login or with the same student ID), `renderPdf(code, session)` (admin / holder only) |
| `controllers/certificate.controller.js` | `board`, `issue`, `update`, `remove`, `pdf`, `mine`, `signature`, `setSignature`, `removeSignature` |
| `services/event-certificate.service.js` | Event certificates: `listEvents`, `getEventBoard`, `createEvent` / `updateEvent` / `deleteEvent`, `addRecipients`, `updateEventCertificate`, `deleteEventCertificate`, `renderEventPdf(code, session)`, `renderEventBundle(eventId, { type })`, `wordingFor`, `eventDateText`; **`verifyCertificate(code)`** — universal lookup for the verify page |
| `controllers/event-certificate.controller.js` | `list`, `create`, `show`, `update`, `remove`, `addRecipients`, `bundle`, `updateCertificate`, `removeCertificate`, `pdf` |
| `services/upload.service.js` | `UPLOAD_DIR`, `UPLOAD_FOLDERS` (max size per folder), `saveImage(form, { session })`, `readUpload(parts)` |
| `controllers/upload.controller.js` | `upload` |
| `jobs.js` | `startJobs()` — donation reminders every 5 min (started by `instrumentation.js`) |
| `services/alumni.service.js` | `getApprovedAlumni` (directory shape), `getAlumniBySlug` (public profile, private fields stripped), `getRelatedAlumni`, `ensureAlumniSlug`; `listAlumni`, `createAlumni`, `updateAlumni`, `deleteAlumni`, `countAlumni` |

### `src/lib/` — shared utilities
| File | Exports |
| --- | --- |
| `db.js` | default `connectDB()` (cached Mongoose connection) |
| `session.js` | `SESSION_COOKIE` (`'token'`), `createSessionToken`, `setSessionCookie`, `clearSessionCookie` |
| `auth-guard.js` | `verifySessionToken`, `getSession(req)`, `requireRole(req, roles)`, `requireAdmin(req)` (role `admin` only), `getServerSession()`, `homeForRole`, `unauthorizedResponse()` |
| `rate-limit.js` | `isRateLimited(key, { limit, windowMs })` (in-memory) |
| `dedupe-guard.js` | `findRecentDuplicate(Model, query, windowMinutes)` |
| `secret-box.js` | `encryptSecret`, `decryptSecret` (AES-256-GCM, key from `JWT_SECRET`) |
| `certificate-pdf.js` | server-only `certificatePdf({ certificate, template, signatures, verifyUrl, club, body?, details? })` (pdf-lib + qrcode, A4 landscape, QR → verify page), `certificatesPdf(pages, { title, club })` (many certificates in one PDF), `pdfSafe`, `fillTemplate` |
| `gallery.js` | `scanGalleryFolder()` (server-only: scans `public/gallery`, image dimensions, albums, captions — used for importing), `imageSize(buffer)`, `DEFAULT_ALBUM` |
| `news-utils.js` | `readingTime`, `eventStatus`, `toCard` (client-safe card data), `todayISO` (site timezone) |
| `news-format.js` | `textToBlocks` / `blocksToText` (editor text ⇄ body blocks), `textToGuests` / `guestsToText` |
| `user-agent.js` | `parseUserAgent(ua)` → `{ browser, os, device }` |
| `visitor.js` | `detectSource`, `getClientIp`, `resolveCountry` |
| `api-client.js` | axios `api` (public) and `apiSecure` (with credentials), base `/api`; `apiError(err)` |
| `redirect.js` | `safeRedirect(from, role, fallback)` (same-site paths only; /dashboard for admins), `isMembersOnlyPath(pathname)` |
| `image-encode.js` | server-only `encodeImage(buffer, { maxEdge })` (sharp loaded lazily → WebP; without sharp keeps the original JPEG / PNG / WebP / GIF), `sniffImage(buffer)` — used by gallery + uploads |
| `seo.js` | `SITE_URL`, `absoluteUrl(path)`, `describe(text, max)`, `organizationSchema(contact)` |
| `utils.js` | `cn`, `escapeHtml`, `escapeRegex`, `formatDate` (site timezone), `formatCalendarDate`, `slugify` |
| `timezone.js` | `DEFAULT_TIME_ZONE` (`Asia/Dhaka`), `setTimeZone` / `getTimeZone` (set by `app/layout.jsx` on the server and `AppShell` in the browser), `todayInTimeZone`, `isValidTimeZone`, `offsetLabel` |

### `src/models/` — Mongoose (relative imports use `.js` so `scripts/` can load them in plain Node)
| Model | Fields |
| --- | --- |
| `User` | name, email (unique), password (bcrypt via pre-save hook, `select:false`), role `admin\|student\|alumni`, status `active\|pending\|suspended` (pending = signed up, waiting for an admin), phone, lastLoginAt; `checkPassword()` |
| `AdminProfile` | user (unique), designation, department, employeeId, office, photo, bio, expertise[], links |
| `StudentProfile` | user (unique), studentId, department, batch, semester, section, photo, bio, skills[], links |
| `AlumniProfile` | user? (unique, sparse), slug (unique, auto from name in a pre-validate hook), name, photo, studentId, department, degree, batch, shift, graduationYear, jobTitle, company, industry, location, country, bio, quote, skills[], achievements[], experience[{title, company, location, start, end, description}], education[{degree, institution, start, end}], links, openToMentor, showEmail, phone, showPhone (email / phone shown only to signed-in members, and only when shared), featured, approved, spotlight (featured-alumni slideshow), hideProfile (the alumnus' own "keep me off the website") |
| `Executive` | slug (unique), name, kind `student\|faculty`, studentId, batch, department, shift `day\|evening`, designation, employeeId, school, office, officePhone (public faculty details), phone + personalEmail (`select:false`, admin-only), photo, bio, links (links.email = public official email), signature {data (select:false), contentType, size, version} (faculty, printed on certificates), user? — required: student → ID, batch, department, shift; faculty → department, designation (enforced in `executive.service.js`) |
| `Certificate` | code (unique, e.g. `SACC-2026-7KQ4MZ`; its QR opens the verify page), executive, year (unique per executive+year), role, recipient snapshot (name, studentId, batch, department, shift), signers [{executive, name, role, designation, department}], issuedOn, issuedBy, revoked |
| `AlumniRequest` | user, name, email, studentId, department, batch, shift, degree, graduationYear, jobTitle, company, location, note, hideProfile, status `pending\|approved\|rejected`, adminNote, reviewedBy, reviewedAt |
| `CertificateSigners` | year (unique), signers [{executive, role}] in print order — who signs that year's executive certificates (none → top 3 advisors) |
| `CertificateEvent` | title, date, endDate, venue, organizer, issuedOn, signers [{executive?, name, role, designation, department}], wording (per type `{ title, body }`), publicPdf, createdBy |
| `EventCertificate` | code (unique, `SACC-E26-XXXXXX`), event → CertificateEvent, type `participant\|winner\|speaker\|guest\|judge\|volunteer\|organizer`, recipient {name, institution, email}, detail (position / topic / team…), revoked, issuedBy |
| `CommitteePosition` | executive → Executive, year, type `advisor\|executive`, role, order (unique per executive+year+role) |
| `Post` | slug (unique), type `article\|event`, status `published\|draft`, category, title, excerpt, cover, date `YYYY-MM-DD`, author{name,role,verified}, tags[], featured, body[blocks], event{…}, createdBy |
| `MembershipApplication` | firstName, lastName, personalEmail, phone, backupPhone, studentId, department, batch, shift, tshirtSize, bloodGroup, facebook, paymentMethod, paymentFrom, transactionId, amount, softSkills[], experience, gender `male\|female` (required on new applications; admins can set it), photo{data (select:false), contentType, size}, status `draft\|approved\|rejected`, user → User (the member's login), accountCreated, adminNote, reviewedBy, reviewedAt, joinedAt, expiresAt, ip |
| `DriveFile` | fileId (unique), resourceKey, owned (uploaded by the site), public, kind image\|video, name, mimeType, size, width, height — allowlist for `/api/drive/file/<id>` |
| `GalleryPhoto` | source `upload\|folder\|news\|drive`, driveId, src, image{data (select:false), contentType, size}, version, width, height, caption, album, post → Post, featured, serial (display order; pinned → serial → newest), hidden, deletedAt (folder photos), createdBy |
| `Payment` | type `membership\|renewal\|donation`, status `draft\|pending\|verified\|rejected` (`draft` = unfinished donation: resumeToken (select:false), remindersSent, reminders [{at, auto, sent, error}]), user, application, payer snapshot (name, email, phone, studentId, batch), amount, years, method, paidFrom, transactionId, note, adminNote, paidAt, periodStart/End, recordedBy, reviewedBy/At |
| `Setting` | key (unique: `site`, `contact`, `about`, `membership`, `payments`, `email`, `certificate`), value (Mixed), updatedBy |
| `LoginLog` | user?, email, name, role, success, reason, ip, country, city, browser, os, device, userAgent, createdAt (TTL 180 days) |
| `ActivityLog` | user, name, email, role, action, entity, entityId, summary, method, path, ip, country, browser, os, device, createdAt (TTL 180 days) |
| `ContactMessage` | fullName, email, phone, subject, message, status `unread\|read\|replied` (`CONTACT_STATUSES`) |
| `VisitorLog` | ip, country, referrer, source `Direct\|Search Engine\|Referral`, sourceName, path, userAgent, createdAt |
| `shared.js` | `LinksSchema` (linkedin, googleScholar, researchGate, ieee, github, facebook, website, email), `LINK_KEYS` |

## Request flows

- **Auth:** `LoginView` → `AuthProvider.signIn` → `POST /api/auth/sign-in` → `createSessionToken` + httpOnly `token` cookie (JWT with role) → redirect by role (admin → `/dashboard`, others → `/account`) → `proxy.js` checks the JWT + role → API routes check roles in `route(…, { roles })`
- **Register (alumni / faculty):** `RegisterView` → `POST /api/auth/register` → `User` (status `pending`) + role profile → emails (user: waiting, club inbox: to approve) → admin approves in Users (or, for alumni, by approving the directory entry in Alumni — the login and the entry are one record) → `activateUser` → "approved, sign in" email
- **Users never see or change their role:** it is not shown in the account pages / navbar, and `/api/profile` only accepts name, phone and profile fields
- **Content:** dashboard manager → `/api/news|executives|committee|alumni` → service → MongoDB → public pages read the same services on the next request
- **Membership:** `JoinForm` (incl. password) → `POST /api/membership` (FormData) → `submitApplication` (registration open? valid? photo is a real image? not a duplicate?) → pending student `User` + `StudentProfile` (or links an existing active account when its password matches) → `MembershipApplication` status `draft` → reviewed in `/dashboard/membership`: approve activates the login (+ welcome email with sign-in link); deleting an application removes a never-approved login
- **Tracking:** `route()` in `src/server/http.js` writes an `ActivityLog` for every successful POST/PUT/PATCH/DELETE by a signed-in user; `auth.controller` writes a `LoginLog` for every sign-in attempt (and registration)
- **Loading:** each data page has `loading.jsx` (skeletons in `src/components/loading/PageSkeletons.jsx`); dashboard tables/cards/editors show skeletons while `useApi` loads; `NavigationProgress` shows a top bar on link clicks; the root layout reads the timezone through a 60 s in-memory cache
- **Contact:** `ContactForm` → `POST /api/contact` → `findRecentDuplicate` → `ContactMessage.create` → (after response) auto-reply + club-inbox email → shown in `/dashboard/contact-messages`
- **Traffic:** `AppShell` (once per browser session) → `POST /api/visitor/log` → `VisitorLog` → `/api/visitor/summary` (footer) and `/api/visitor/stats` (dashboard)

## Conventions
- API routes: wrap handlers with `route()` (it connects to the DB and handles errors); respond `{ success, message?, data? }`
- Services clean every input with `clean()` / explicit checks — never pass a request body straight to Mongoose
- Dynamic route `params` are async: `const { slug } = await params;`
- Add `'use client'` only to components that need hooks or the browser
- Keep this map up to date when you add, move, or delete files
