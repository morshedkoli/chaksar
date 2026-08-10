'use client';

import React, { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { FamilyMember } from '../../lib/types';
import { bn } from '../../lib/bangla';

interface DataToolsProps {
  members: FamilyMember[];
  /** True while a write is in flight, so the buttons can be held shut. */
  isSaving: boolean;
  /**
   * Receives the parsed JSON exactly as the file had it. Validation happens on
   * the server, which is the only place it counts — this form is not the only
   * way to reach that action.
   */
  onImport: (raw: unknown) => Promise<boolean>;
}

type Notice = { tone: 'ok' | 'error'; text: string } | null;

const card = 'rounded-xl border border-stone-800 bg-stone-950/60 p-5';
const heading = 'flex items-center gap-2 text-sm font-semibold text-stone-200';

export default function DataTools({ members, isSaving, onImport }: DataToolsProps) {
  const [notice, setNotice] = useState<Notice>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(members, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `family-tree-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice({ tone: 'ok', text: `${bn(members.length)} জন সদস্যের তথ্য ডাউনলোড হয়েছে।` });
  };

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setNotice(null);
    try {
      const raw: unknown = JSON.parse(await file.text());
      const count = Array.isArray(raw) ? raw.length : 0;

      // A rejected import reports through the store's error banner, so there is
      // nothing to add here beyond staying quiet.
      if (await onImport(raw)) {
        setNotice({ tone: 'ok', text: `${bn(count)} জন সদস্য যুক্ত করা হয়েছে।` });
      }
    } catch {
      setNotice({ tone: 'error', text: 'ফাইলটি পড়া যায়নি — এটি সঠিক JSON নয়।' });
    } finally {
      // Allow re-selecting the same file after a failed attempt.
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      {notice && (
        <p
          role="status"
          className={`rounded-lg border px-3.5 py-2.5 text-sm ${
            notice.tone === 'ok'
              ? 'border-emerald-900/60 bg-emerald-950/40 text-emerald-300'
              : 'border-rose-900/60 bg-rose-950/40 text-rose-300'
          }`}
        >
          {notice.text}
        </p>
      )}

      <div className={card}>
        <h3 className={heading}>
          <Download className="h-4 w-4 text-emerald-400" />
          ব্যাকআপ নামিয়ে রাখুন
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
          সব সদস্য, সম্পর্ক ও জীবনী JSON ফাইলে নামিয়ে নিন। এটিই একমাত্র কপি — পুরো বংশতালিকা
          কেবল এই ব্রাউজারেই জমা থাকে, আর কোথাও নয়।
        </p>
        <button
          type="button"
          onClick={handleExport}
          className="mt-4 flex items-center gap-2 rounded-lg border border-stone-700 bg-stone-900 px-4 py-2 text-xs font-semibold text-stone-200 transition-colors hover:bg-stone-800"
        >
          <Download className="h-3.5 w-3.5" />
          JSON ডাউনলোড করুন
        </button>
      </div>

      <div className={card}>
        <h3 className={heading}>
          <Upload className="h-4 w-4 text-teal-400" />
          ব্যাকআপ থেকে ফিরিয়ে আনুন
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
          JSON ফাইলের তথ্য দিয়ে পুরো বংশতালিকা বদলে যাবে। প্রতিটি তথ্য আগে যাচাই করা হয় — কোথাও
          ভুল থাকলে কিছুই বদলানো হয় না।
        </p>
        <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-stone-700 bg-stone-900 px-4 py-2 text-xs font-semibold text-stone-200 transition-colors hover:bg-stone-800">
          <Upload className="h-3.5 w-3.5" />
          ফাইল বেছে নিন
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            onChange={handleImport}
            className="hidden"
          />
        </label>
      </div>
    </div>
  );
}
