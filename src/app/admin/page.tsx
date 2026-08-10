import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import AdminView from '../../components/admin/AdminView';
import DatabaseError from '../../components/DatabaseError';
import { getSession } from '../../lib/auth/session';
import { listMembers } from '../../lib/db/members';
import type { FamilyMember } from '../../lib/types';

export const metadata: Metadata = {
  title: 'ব্যবস্থাপনা — দৌলতপাড়া',
  description: 'পরিবারের সদস্য যোগ করুন, সম্পাদনা করুন ও সাজিয়ে রাখুন।',
};

/**
 * This page reads a cookie, so it must render per request rather than being
 * prerendered at build time.
 */
export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  // Checked here as well as in proxy.ts. Next's docs warn that a matcher change
  // can silently remove proxy coverage, so the page never trusts it alone.
  const session = await getSession();
  if (!session) redirect('/login?next=%2Fadmin');

  let members: FamilyMember[];
  try {
    members = await listMembers();
  } catch (error) {
    console.error('Could not load the family tree for the admin area', error);
    return <DatabaseError />;
  }

  return (
    // AdminView reads search params for the ?edit=<id> deep link, which needs a
    // Suspense boundary.
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0b0f0c]">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
        </div>
      }
    >
      <AdminView username={session.username} initialMembers={members} />
    </Suspense>
  );
}
