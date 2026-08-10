'use client';

import React, { useActionState } from 'react';
import { LogIn, Loader2 } from 'lucide-react';
import { login, type LoginState } from '../../app/actions/auth';

interface LoginFormProps {
  /** Admin path to return to after a successful login. */
  next: string;
}

const INITIAL: LoginState = { error: null };

const field =
  'w-full rounded-lg border border-stone-800 bg-stone-950 px-3.5 py-2.5 text-sm text-stone-100 ' +
  'placeholder:text-stone-600 transition-colors focus:border-emerald-600 focus:outline-none';
const label = 'mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-stone-400';

export default function LoginForm({ next }: LoginFormProps) {
  const [state, formAction, pending] = useActionState(login, INITIAL);

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="next" value={next} />

      <div>
        <label className={label} htmlFor="username">
          ব্যবহারকারীর নাম
        </label>
        <input
          id="username"
          name="username"
          className={field}
          autoComplete="username"
          autoFocus
          required
        />
      </div>

      <div>
        <label className={label} htmlFor="password">
          পাসওয়ার্ড
        </label>
        <input
          id="password"
          name="password"
          type="password"
          className={field}
          autoComplete="current-password"
          required
        />
      </div>

      {state.error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-900/60 bg-rose-950/40 px-3.5 py-2.5 text-sm leading-relaxed text-rose-300"
        >
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <LogIn className="h-4 w-4" />
        )}
        {pending ? 'যাচাই করা হচ্ছে…' : 'প্রবেশ করুন'}
      </button>
    </form>
  );
}
