import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/auth-guard';
import DarkPageHeader from '@/components/ui/DarkPageHeader';
import MembersDirectory from '@/components/members/MembersDirectory';

export const metadata = {
  title: 'Club Members',
  robots: { index: false, follow: false }, // members-only page
};

// Reads the session on every request — visitors are sent to sign in and come back here
export const dynamic = 'force-dynamic';

// Navbar → Club Members: current club members, for any signed-in user (proxy.js also guards it)
export default async function MembersPage() {
  if (!(await getServerSession())) redirect(`/login?from=${encodeURIComponent('/members')}`);
  return (
    <>
      <DarkPageHeader
        title="Club"
        accent="Members"
        subtitle="Your fellow members of the South Asia Computer Club — find them by name, ID or department."
        breadcrumbs={[{ label: 'Club Members' }]}
      />
      <div className="container py-12">
        <MembersDirectory site />
      </div>
    </>
  );
}
