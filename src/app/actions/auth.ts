'use server';

import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { isDatabaseConfigured } from '../../lib/db/mongoose';
import { countUsers, verifyUser } from '../../lib/db/users';
import { startSession, endSession, hasSigningKey } from '../../lib/auth/session';

export interface LoginState {
  error: string | null;
}

const MAX_ATTEMPTS = 6;
const LOCKOUT_MS = 10 * 60 * 1000;
const FAILURE_DELAY_MS = 500;

/**
 * In-memory failed-attempt tracker.
 *
 * Deliberately simple: it resets when the server restarts and is not shared
 * between instances, so it slows down a single-source brute force rather than
 * preventing a distributed one. A persistent store would be needed for that.
 */
const attempts = new Map<string, { count: number; blockedUntil: number }>();

async function clientKey(): Promise<string> {
  const list = await headers();
  const forwarded = list.get('x-forwarded-for');
  return forwarded?.split(',')[0]?.trim() || list.get('x-real-ip') || 'unknown';
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!isDatabaseConfigured() || !hasSigningKey()) {
    return {
      error: 'লগইন এখনো চালু করা হয়নি। সার্ভারে MONGODB_URI ও AUTH_SECRET ঠিক করুন।',
    };
  }

  const key = await clientKey();
  const record = attempts.get(key);
  if (record && record.blockedUntil > Date.now()) {
    const minutes = Math.ceil((record.blockedUntil - Date.now()) / 60000);
    return { error: `অনেকবার ভুল হয়েছে। ${minutes} মিনিট পরে আবার চেষ্টা করুন।` };
  }

  const username = String(formData.get('username') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!username || !password) {
    return { error: 'ব্যবহারকারীর নাম ও পাসওয়ার্ড দুটোই দিন।' };
  }

  let matched: boolean;
  try {
    matched = await verifyUser(username, password);
  } catch (error) {
    console.error('Login failed: could not reach the database', error);
    return { error: 'ডেটাবেসের সঙ্গে যোগাযোগ করা যায়নি। কিছুক্ষণ পরে আবার চেষ্টা করুন।' };
  }

  if (!matched) {
    const count = (record?.count ?? 0) + 1;
    attempts.set(key, {
      count,
      blockedUntil: count >= MAX_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0,
    });
    await wait(FAILURE_DELAY_MS);

    // Only when there is no account at all is it safe — and useful — to say so:
    // it tells the operator to run the setup script instead of guessing.
    if ((await countUsers()) === 0) {
      return {
        error: 'কোনো প্রশাসক অ্যাকাউন্ট তৈরি করা হয়নি। সার্ভারে `npm run setup:admin` চালান।',
      };
    }

    // One message for both cases, so it never reveals which field was wrong.
    return { error: 'ব্যবহারকারীর নাম বা পাসওয়ার্ড ভুল।' };
  }

  attempts.delete(key);

  if (!(await startSession(username))) {
    return { error: 'সেশন তৈরি করা যায়নি। সার্ভারের AUTH_SECRET ঠিক আছে কিনা দেখুন।' };
  }

  // Only ever return to an in-app admin path. Accepting an arbitrary value here
  // would turn the login form into an open redirect.
  const requested = String(formData.get('next') ?? '');
  const destination = /^\/admin(\/|\?|$)/.test(requested) ? requested : '/admin';
  redirect(destination);
}

export async function logout(): Promise<void> {
  await endSession();
  redirect('/login');
}
