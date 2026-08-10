import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft, ShieldCheck, TriangleAlert } from 'lucide-react';
import LoginForm from '../../components/auth/LoginForm';
import { getSession, hasSigningKey } from '../../lib/auth/session';
import { isDatabaseConfigured } from '../../lib/db/mongoose';

export const metadata: Metadata = {
  title: 'প্রবেশ — দৌলতপাড়া',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  // Already signed in? Skip the form.
  if (await getSession()) redirect('/admin');

  const { next } = await searchParams;
  const target = next && next.startsWith('/admin') ? next : '/admin';
  // Accounts live in MongoDB now, so both the database and the cookie signing
  // key have to be in place before the form is worth showing.
  const configured = isDatabaseConfigured() && hasSigningKey();

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0b0f0c] px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="rounded-xl border border-emerald-800/60 bg-emerald-950/60 p-2.5">
            <ShieldCheck className="h-6 w-6 text-emerald-400" />
          </div>
          <h1 className="mt-3 text-xl font-bold text-stone-50">ব্যবস্থাপনায় প্রবেশ</h1>
          <p className="mt-1 text-xs leading-relaxed text-stone-500">
            বংশতালিকা সম্পাদনা করতে হলে পরিচয় দিতে হবে।
          </p>
        </div>

        <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-6">
          {configured ? (
            <LoginForm next={target} />
          ) : (
            <div className="space-y-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-300">
                <TriangleAlert className="h-4 w-4" />
                লগইন এখনো চালু হয়নি
              </p>
              <p className="text-xs leading-relaxed text-stone-400">
                সার্ভারে <code className="text-stone-200">MONGODB_URI</code> ও{' '}
                <code className="text-stone-200">AUTH_SECRET</code> ঠিক না করা পর্যন্ত কেউ
                ব্যবস্থাপনায় ঢুকতে পারবেন না। কীভাবে করবেন তা{' '}
                <code className="text-stone-200">.env.example</code> ফাইলে লেখা আছে।
                এরপর প্রশাসক অ্যাকাউন্ট তৈরি করতে{' '}
                <code className="text-stone-200">npm run setup:admin</code> চালান।
              </p>
            </div>
          )}
        </div>

        <Link
          href="/"
          className="mt-6 flex items-center justify-center gap-2 text-xs font-medium text-stone-500 transition-colors hover:text-emerald-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          গাছে ফিরে যান
        </Link>
      </div>
    </main>
  );
}
