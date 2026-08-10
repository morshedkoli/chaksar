'use client';

import React from 'react';
import { LogOut } from 'lucide-react';
import { logout } from '../../app/actions/auth';

export default function LogoutButton() {
  return (
    <form action={logout}>
      <button
        type="submit"
        className="flex items-center gap-2 rounded-lg border border-stone-800 px-3 py-2 text-sm font-medium text-stone-400 transition-colors hover:border-rose-800 hover:text-rose-300"
      >
        <LogOut className="h-4 w-4" />
        <span className="hidden sm:inline">বেরিয়ে যান</span>
      </button>
    </form>
  );
}
