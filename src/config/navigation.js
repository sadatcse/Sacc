import { TbLayoutDashboard } from 'react-icons/tb';
import { FaGlobe, FaEnvelope, FaNewspaper, FaUsers, FaUserTie, FaUserGraduate, FaIdCard, FaLock, FaInfoCircle, FaUserPlus, FaCog, FaSignInAlt, FaHistory, FaImages, FaMoneyBillWave, FaCertificate, FaAward, FaWallet, FaQrcode, FaHandHoldingHeart, FaLightbulb, FaBookOpen } from 'react-icons/fa';

// Public site navigation (Navbar + Footer)
export const mainNav = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Constitution', href: '/constitution' },
  { label: 'Executives', href: '/executives' },
  { label: 'Alumni', href: '/alumni' },
  { label: 'News', href: '/news' },
  { label: 'Gallery', href: '/gallery' },
  { label: 'Club Members', href: '/members', auth: true }, // members-only page: visitors go to sign in (kept out of footer & sitemap)
  { label: 'Contact', href: '/contact' },
  { label: 'Join Us', href: '/join' },
];

// Footer "Explore" column — the main menu without these pages, plus certificate verification
const FOOTER_HIDDEN = ['/gallery', '/join'];
export const footerNav = [...mainNav.filter((link) => !link.auth && !FOOTER_HIDDEN.includes(link.href)), { label: 'Verify Certificate', href: '/certificates' }];

export const legalNav = [
  { label: 'Terms of Use', href: '/legal/termsofuse' },
  { label: 'Privacy Policy', href: '/legal/appprivacypolicy' },
  { label: 'Cookie Policy', href: '/legal/cookiepolicy' },
  { label: 'Refund Policy', href: '/legal/refundpolicy' },
];

// Admin dashboard sidebar (admins = faculty)
export const dashboardNav = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', href: '/dashboard', icon: TbLayoutDashboard },
      { label: 'Traffic Analytics', href: '/dashboard/traffic', icon: FaGlobe },
    ],
  },
  {
    title: 'Content',
    items: [
      { label: 'News & Events', href: '/dashboard/news', icon: FaNewspaper },
      { label: 'Executives', href: '/dashboard/executives', icon: FaUserTie },
      { label: 'Alumni', href: '/dashboard/alumni', icon: FaUserGraduate },
      { label: 'Gallery', href: '/dashboard/gallery', icon: FaImages },
      { label: 'About Page', href: '/dashboard/about', icon: FaInfoCircle },
      { label: 'Constitution', href: '/dashboard/constitution', icon: FaBookOpen },
      { label: 'Project Showcase', href: '/dashboard/projects', icon: FaLightbulb },
    ],
  },
  {
    title: 'Certificates',
    items: [
      { label: 'Executive Certificates', href: '/dashboard/certificates', icon: FaCertificate },
      { label: 'Event Certificates', href: '/dashboard/event-certificates', icon: FaAward },
      { label: 'Verify Page', href: '/certificates', icon: FaQrcode, external: true }, // public page
    ],
  },
  {
    title: 'People',
    items: [
      { label: 'Membership', href: '/dashboard/membership', icon: FaUserPlus },
      { label: 'Payments', href: '/dashboard/payments', icon: FaMoneyBillWave },
      { label: 'Payment Methods', href: '/dashboard/payment-methods', icon: FaWallet },
      { label: 'Users', href: '/dashboard/users', icon: FaUsers },
    ],
  },
  {
    title: 'Security',
    items: [
      { label: 'Login History', href: '/dashboard/login-history', icon: FaSignInAlt },
      { label: 'User Activity', href: '/dashboard/activity', icon: FaHistory },
    ],
  },
  {
    title: 'Inbox',
    items: [{ label: 'Contact Messages', href: '/dashboard/contact-messages', icon: FaEnvelope }],
  },
  {
    title: 'System',
    items: [
      { label: 'Settings', href: '/dashboard/settings', icon: FaCog },
      { label: 'My Profile', href: '/dashboard/profile', icon: FaIdCard },
    ],
  },
];

// Tabs on /account (students & alumni)
export const accountNav = [
  { label: 'Profile', href: '/account', icon: FaIdCard },
  { label: 'Password', href: '/account/security', icon: FaLock },
  { label: 'Club Members', href: '/account/members', icon: FaUsers, roles: ['student'] },
  { label: 'Payments', href: '/account/payments', icon: FaMoneyBillWave, roles: ['student'] },
  { label: 'Donate', href: '/account/payments', icon: FaHandHoldingHeart, roles: ['alumni'] }, // same page, donation form for alumni
  { label: 'Certificates', href: '/account/certificates', icon: FaCertificate, roles: ['student', 'alumni'] },
];

// Routes where the public Navbar/Footer are hidden
export const appOnlyRoutes = ['/dashboard', '/account', '/login', '/register'];
