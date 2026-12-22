'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { HiMenu, HiX } from 'react-icons/hi';
import { FaSignOutAlt, FaUserCircle, FaUserPlus } from 'react-icons/fa';
import { mainNav } from '@/config/navigation';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api-client';
import { isMembersOnlyPath } from '@/lib/redirect';
import Container from '@/components/ui/Container';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import UserMenu, { Avatar, userMenuLinks } from './UserMenu';

const JOIN_HREF = '/join';

function isActive(pathname, href) {
  return href === '/' ? pathname === '/' : pathname.startsWith(href);
}

// Sticky site header. Desktop (lg+): inline links + Join / Sign in / theme. Mobile: full-screen menu.
export default function Navbar() {
  const pathname = usePathname() || '/';
  // The menu remembers the page it was opened on, so navigating closes it
  const [openOn, setOpenOn] = useState(null);
  const open = openOn === pathname;
  const setOpen = (value) => setOpenOn(value ? pathname : null);
  const router = useRouter();
  // Signed-in user (null = visitor, undefined = still checking — show neither button nor avatar yet)
  const [user, setUser] = useState(undefined);
  // "Join Us" is shown as a button. Members-only links (Club Members) show to everyone — visitors are sent to sign in.
  const links = mainNav.filter((l) => l.href !== JOIN_HREF);

  useEffect(() => {
    let active = true;
    api
      .get('/auth/session', { withCredentials: true })
      .then((res) => active && setUser(res.data.data || null))
      .catch(() => active && setUser(null));
    return () => {
      active = false;
    };
  }, []);

  const logOut = async () => {
    setOpen(false);
    await api.post('/auth/logout', {}, { withCredentials: true }).catch(() => {});
    setUser(null);
    if (isMembersOnlyPath(pathname)) router.replace('/');
    router.refresh();
  };

  // Lock page scroll while the menu is open
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line/10 bg-canvas/85 backdrop-blur-md">
      <Container className="flex h-16 max-w-7xl 2xl:max-w-screen-2xl items-center justify-between gap-4">
        <Logo />

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(pathname, link.href) ? 'page' : undefined}
              className={cn(
                'rounded-md px-2.5 py-2 text-sm font-medium transition-colors xl:px-3.5',
                isActive(pathname, link.href) ? 'text-orange-600 dark:text-orange-400' : 'text-muted hover:text-ink'
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle className="hidden sm:flex" />
          {user === null && (
            <Link
              href={`/login?from=${encodeURIComponent(pathname)}`}
              className="hidden items-center gap-2 rounded-lg border border-line/15 px-3.5 py-2 text-sm font-semibold text-body transition-colors hover:border-orange-500/60 hover:text-ink lg:inline-flex"
            >
              <FaUserCircle aria-hidden /> Sign in
            </Link>
          )}
          <Link
            href={JOIN_HREF}
            className="hidden items-center gap-2 rounded-lg bg-gradient-to-r from-red-600 to-orange-500 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-orange-500/20 transition-opacity hover:opacity-90 sm:inline-flex"
          >
            <FaUserPlus aria-hidden /> Join Us
          </Link>
          {user && <UserMenu user={user} onLogout={logOut} />}
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-body hover:bg-line/5 lg:hidden"
            onClick={() => setOpen(!open)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-menu"
          >
            {open ? <HiX size={24} /> : <HiMenu size={24} />}
          </button>
        </div>
      </Container>

      {/* Mobile / tablet menu (explicit height: the blurred header is its containing block, so bottom-0 would collapse it) */}
      {open && (
        <div id="mobile-menu" className="fixed inset-x-0 top-16 z-40 h-[calc(100dvh-4rem)] overflow-y-auto bg-canvas lg:hidden">
          <Container className="flex flex-col gap-1 py-4">
            <nav className="flex flex-col" aria-label="Mobile">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive(pathname, link.href) ? 'page' : undefined}
                  className={cn(
                    'rounded-lg px-4 py-3.5 text-base font-medium transition-colors',
                    isActive(pathname, link.href) ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400' : 'text-body hover:bg-line/5'
                  )}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            {user && (
              <div className="mt-4 rounded-xl border border-line/10 bg-surface p-2">
                <div className="flex items-center gap-3 px-2 py-2">
                  <Avatar user={user} size={44} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{user.name}</p>
                    <p className="truncate text-sm text-subtle">{user.email}</p>
                  </div>
                </div>
                {userMenuLinks(user).map(({ label, href, icon: Icon }) => (
                  <Link key={href} href={href} className="flex items-center gap-3 rounded-lg px-3 py-3 font-medium text-body hover:bg-line/5">
                    <Icon aria-hidden className="text-muted" /> {label}
                  </Link>
                ))}
                <button type="button" onClick={logOut} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400">
                  <FaSignOutAlt aria-hidden /> Log out
                </button>
              </div>
            )}
            <div className={cn('mt-4 grid gap-3 border-t border-line/10 pt-5', user === null && 'sm:grid-cols-2')}>
              <Link
                href={JOIN_HREF}
                className="flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-600 to-orange-500 px-4 py-3 font-semibold text-white"
              >
                <FaUserPlus aria-hidden /> Join the Club
              </Link>
              {user === null && (
                <Link href={`/login?from=${encodeURIComponent(pathname)}`} className="flex items-center justify-center gap-2 rounded-lg border border-line/15 px-4 py-3 font-semibold text-body">
                  <FaUserCircle aria-hidden /> Sign in
                </Link>
              )}
            </div>
            <ThemeToggle variant="row" className="mt-3" />
          </Container>
        </div>
      )}
    </header>
  );
}
