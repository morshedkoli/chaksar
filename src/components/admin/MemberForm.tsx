'use client';

import React, { useState } from 'react';
import { Check, X, Sprout } from 'lucide-react';
import { FamilyMember, Gender, LifeStatus } from '../../lib/types';
import { generationFor, invalidParentIds } from '../../lib/familyStore';
import { bn } from '../../lib/bangla';

interface MemberFormProps {
  members: FamilyMember[];
  /** Member being edited, or null to create a new one. */
  editing: FamilyMember | null;
  onSubmit: (values: Omit<FamilyMember, 'id' | 'createdAt'>) => void;
  onCancel: () => void;
}

interface FormState {
  name: string;
  gender: Gender;
  status: LifeStatus;
  birthYear: string;
  deathYear: string;
  parentId: string;
  relationTitle: string;
  bio: string;
}

const EMPTY: FormState = {
  name: '',
  gender: 'male',
  status: 'alive',
  birthYear: '',
  deathYear: '',
  parentId: '',
  relationTitle: '',
  bio: '',
};

const fromMember = (member: FamilyMember): FormState => ({
  name: member.name,
  gender: member.gender,
  status: member.status,
  birthYear: member.birthYear ?? '',
  deathYear: member.deathYear ?? '',
  parentId: member.parentId ?? '',
  relationTitle: member.relationTitle ?? '',
  bio: member.bio ?? '',
});

const field =
  'w-full rounded-lg border border-stone-800 bg-stone-950 px-3.5 py-2.5 text-sm text-stone-100 ' +
  'placeholder:text-stone-600 transition-colors focus:border-emerald-600 focus:outline-none';
const label = 'mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-stone-400';

export default function MemberForm({ members, editing, onSubmit, onCancel }: MemberFormProps) {
  // Seeded once. The caller keys this component on the member being edited, so
  // switching members remounts it with fresh state rather than syncing in an
  // effect — see https://react.dev/learn/you-might-not-need-an-effect
  const [form, setForm] = useState<FormState>(editing ? fromMember(editing) : EMPTY);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  // A member cannot descend from itself, so its own subtree is not selectable.
  const blocked = invalidParentIds(members, editing?.id ?? null);
  const parentOptions = members.filter((m) => !blocked.has(m.id));

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    const name = form.name.trim();
    if (!name) {
      setError('নাম লেখা আবশ্যক।');
      return;
    }

    const birth = form.birthYear.trim();
    const death = form.status === 'deceased' ? form.deathYear.trim() : '';
    if (birth && death && Number(death) < Number(birth)) {
      setError('মৃত্যুসাল জন্মসালের আগে হতে পারে না।');
      return;
    }

    const parentId = form.parentId || null;
    onSubmit({
      name,
      gender: form.gender,
      status: form.status,
      birthYear: birth || undefined,
      deathYear: death || undefined,
      parentId,
      relationTitle: form.relationTitle.trim() || undefined,
      bio: form.bio.trim() || undefined,
      generation: generationFor(members, parentId),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="md:col-span-2">
          <label className={label} htmlFor="member-name">
            পুরো নাম <span className="text-emerald-500">*</span>
          </label>
          <input
            id="member-name"
            className={field}
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="যেমন: আব্দুল করিম মোল্লা"
            autoComplete="off"
          />
        </div>

        <div className="md:col-span-2">
          <span className={label}>জীবিত অবস্থা</span>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => set('status', 'alive')}
              className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-semibold transition-all ${
                form.status === 'alive'
                  ? 'border-emerald-600 bg-emerald-950/70 text-emerald-300'
                  : 'border-stone-800 bg-stone-950 text-stone-500 hover:border-stone-700'
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              জীবিত
            </button>
            <button
              type="button"
              onClick={() => set('status', 'deceased')}
              className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-semibold transition-all ${
                form.status === 'deceased'
                  ? 'border-stone-500 bg-stone-800/70 text-stone-200'
                  : 'border-stone-800 bg-stone-950 text-stone-500 hover:border-stone-700'
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-full bg-stone-500" />
              প্রয়াত
            </button>
          </div>
        </div>

        <div className="md:col-span-2">
          <label className={label} htmlFor="member-parent">
            বাবা
          </label>
          <select
            id="member-parent"
            className={field}
            value={form.parentId}
            onChange={(e) => set('parentId', e.target.value)}
          >
            <option value="">কেউ নন — ইনি মূল পুরুষ</option>
            {parentOptions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {bn(m.generation)} নম্বর পুরুষ
              </option>
            ))}
          </select>
          {editing && parentOptions.length < members.length - 1 && (
            <p className="mt-1.5 text-[11px] text-stone-500">
              এই সদস্যের নিজের বংশধরদের তালিকায় রাখা হয়নি — কেউ নিজের বংশধরের সন্তান হতে পারে না।
            </p>
          )}
        </div>

        <div>
          <label className={label} htmlFor="member-birth">
            জন্মসাল
          </label>
          <input
            id="member-birth"
            className={field}
            value={form.birthYear}
            onChange={(e) => set('birthYear', e.target.value)}
            placeholder="1918"
            inputMode="numeric"
          />
        </div>

        {form.status === 'deceased' ? (
          <div>
            <label className={label} htmlFor="member-death">
              মৃত্যুসাল
            </label>
            <input
              id="member-death"
              className={field}
              value={form.deathYear}
              onChange={(e) => set('deathYear', e.target.value)}
              placeholder="1995"
              inputMode="numeric"
            />
          </div>
        ) : (
          <div>
            <label className={label} htmlFor="member-gender">
              লিঙ্গ
            </label>
            <select
              id="member-gender"
              className={field}
              value={form.gender}
              onChange={(e) => set('gender', e.target.value as Gender)}
            >
              <option value="male">পুরুষ</option>
              <option value="female">নারী</option>
              <option value="other">অন্যান্য</option>
            </select>
          </div>
        )}

        <div>
          <label className={label} htmlFor="member-relation">
            পরিবারে পরিচয়
          </label>
          <input
            id="member-relation"
            className={field}
            value={form.relationTitle}
            onChange={(e) => set('relationTitle', e.target.value)}
            placeholder="যেমন: বড় ছেলে, নাতনি"
          />
        </div>

        {form.status === 'deceased' && (
          <div>
            <label className={label} htmlFor="member-gender-alt">
              লিঙ্গ
            </label>
            <select
              id="member-gender-alt"
              className={field}
              value={form.gender}
              onChange={(e) => set('gender', e.target.value as Gender)}
            >
              <option value="male">পুরুষ</option>
              <option value="female">নারী</option>
              <option value="other">অন্যান্য</option>
            </select>
          </div>
        )}

        <div className="md:col-span-2">
          <label className={label} htmlFor="member-bio">
            জীবন ও স্মৃতি
          </label>
          <textarea
            id="member-bio"
            rows={4}
            className={`${field} resize-y`}
            value={form.bio}
            onChange={(e) => set('bio', e.target.value)}
            placeholder="পেশা, স্বভাব, কিংবা পরিবারে যাঁর কথা এখনো বলা হয়…"
          />
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-900/60 bg-rose-950/40 px-3.5 py-2.5 text-sm text-rose-300"
        >
          {error}
        </p>
      )}

      <div className="flex items-center justify-end gap-3 border-t border-stone-800 pt-5">
        <button
          type="button"
          onClick={onCancel}
          className="flex items-center gap-2 rounded-lg border border-stone-800 px-4 py-2.5 text-sm font-medium text-stone-400 transition-colors hover:bg-stone-900 hover:text-stone-200"
        >
          <X className="h-4 w-4" />
          বাতিল
        </button>
        <button
          type="submit"
          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-950/50 transition-colors hover:bg-emerald-500"
        >
          {editing ? <Check className="h-4 w-4" /> : <Sprout className="h-4 w-4" />}
          {editing ? 'পরিবর্তন সংরক্ষণ করুন' : 'নতুন শাখা যোগ করুন'}
        </button>
      </div>
    </form>
  );
}
