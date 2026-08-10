import React from 'react';
import { DatabaseZap } from 'lucide-react';

/**
 * Shown when MongoDB cannot be reached. The detail is deliberately vague — a
 * connection string can carry credentials, so it never reaches the browser; the
 * real error is logged on the server instead.
 */
export default function DatabaseError() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0b0f0c] px-6 text-stone-200">
      <div className="max-w-md rounded-xl border border-rose-900/50 bg-rose-950/20 p-8 text-center">
        <DatabaseZap className="mx-auto h-8 w-8 text-rose-400" aria-hidden="true" />
        <h1 className="mt-4 text-lg font-bold">বংশতালিকা আনা যায়নি</h1>
        <p className="mt-2 text-sm leading-relaxed text-stone-400">
          ডেটাবেসের সঙ্গে সংযোগ করা যাচ্ছে না। সার্ভারে <code>MONGODB_URI</code> ঠিক আছে কিনা
          দেখুন, তারপর পাতাটি আবার লোড করুন।
        </p>
      </div>
    </main>
  );
}
