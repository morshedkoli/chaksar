'use client';

import React, { useCallback, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, LayoutDashboard, Users, UserPlus, Database, TreePine, X } from 'lucide-react';
import { FamilyMember } from '../../lib/types';
import { useFamilyStore } from '../../lib/familyStore';
import MemberForm from './MemberForm';
import MemberTable from './MemberTable';
import DataTools from './DataTools';
import LogoutButton from '../auth/LogoutButton';
import { bn } from '../../lib/bangla';

interface AdminViewProps {
  /** Signed-in admin, shown so it is obvious whose session is active. */
  username: string;
  /** The tree as MongoDB has it, read by the page on this request. */
  initialMembers: FamilyMember[];
}

type Section = 'overview' | 'members' | 'edit' | 'data';

const NAV: Array<{ id: Section; label: string; icon: typeof Users }> = [
  { id: 'overview', label: 'সারসংক্ষেপ', icon: LayoutDashboard },
  { id: 'members', label: 'সদস্যগণ', icon: Users },
  { id: 'edit', label: 'নতুন সদস্য', icon: UserPlus },
  { id: 'data', label: 'তথ্য ও ব্যাকআপ', icon: Database },
];

export default function AdminView({ username, initialMembers }: AdminViewProps) {
  const searchParams = useSearchParams();
  const {
    members,
    isSaving,
    error,
    clearError,
    addMember,
    updateMember,
    deleteMember,
    replaceAll,
  } = useFamilyStore(initialMembers);

  const [pendingDelete, setPendingDelete] = useState<FamilyMember | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  /*
   * The URL seeds the view (/admin?edit=<id> deep-links from the tree's detail
   * modal) and any interaction takes over from there. Deriving it this way
   * rather than syncing state in an effect means it is correct on the very
   * first render, whenever the search params happen to resolve.
   */
  const editParam = searchParams.get('edit');
  const [nav, setNav] = useState<{ section: Section; editingId: string | null } | null>(null);
  const section: Section = nav?.section ?? (editParam ? 'edit' : 'overview');
  const editingId = nav ? nav.editingId : editParam;

  const go = useCallback(
    (next: Section, id: string | null = null) => setNav({ section: next, editingId: id }),
    []
  );

  const editing = useMemo(
    () => members.find((m) => m.id === editingId) ?? null,
    [members, editingId]
  );

  const stats = useMemo(() => {
    const living = members.filter((m) => m.status === 'alive').length;
    return {
      total: members.length,
      living,
      deceased: members.length - living,
      generations: members.reduce((max, m) => Math.max(max, m.generation), 0) + 1,
    };
  }, [members]);

  const flashTimer = useRef<number | undefined>(undefined);
  const announce = useCallback((text: string) => {
    setFlash(text);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 4000);
  }, []);

  const startEdit = (member: FamilyMember) => go('edit', member.id);
  const startCreate = () => go('edit', null);

  const handleSubmit = async (values: Omit<FamilyMember, 'id' | 'createdAt'>) => {
    // Only report success once the database has actually taken the change; the
    // store surfaces the reason on the error banner if it has not.
    const saved = editing
      ? await updateMember(editing.id, values)
      : await addMember(values);

    if (!saved) return;

    announce(
      editing
        ? `${values.name}-এর তথ্য সংরক্ষণ করা হয়েছে।`
        : `${values.name} বংশতালিকায় যুক্ত হয়েছেন।`
    );
    go('members');
  };

  return (
    <div className="min-h-screen bg-[#0b0f0c] text-stone-100">
      <header className="sticky top-0 z-30 border-b border-stone-800/80 bg-stone-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-emerald-800/60 bg-emerald-950/60 p-2">
              <TreePine className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">বংশবৃক্ষ ব্যবস্থাপনা</h1>
              <p className="text-xs text-stone-500">
                প্রবেশ করেছেন: <span className="text-stone-400">{username}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="flex items-center gap-2 rounded-lg border border-stone-800 px-4 py-2 text-sm font-medium text-stone-300 transition-colors hover:border-emerald-700 hover:text-emerald-300"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">গাছে ফিরে যান</span>
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-8 md:flex-row">
        <nav aria-label="ব্যবস্থাপনার বিভাগ" className="md:w-52 md:flex-shrink-0">
          <ul className="flex gap-1 overflow-x-auto md:sticky md:top-24 md:flex-col md:overflow-visible">
            {NAV.map(({ id, label, icon: Icon }) => {
              const active = section === id;
              const text = id === 'edit' && editing ? 'সদস্য সম্পাদনা' : label;
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => go(id, id === 'edit' ? editingId : null)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-emerald-950/70 text-emerald-300 ring-1 ring-emerald-800/70'
                        : 'text-stone-400 hover:bg-stone-900 hover:text-stone-200'
                    }`}
                  >
                    <Icon className="h-4 w-4 flex-shrink-0" />
                    {text}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <main className="min-w-0 flex-1 space-y-6">
          {flash && (
            <p
              role="status"
              className="rounded-lg border border-emerald-900/60 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-300"
            >
              {flash}
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start justify-between gap-4 rounded-lg border border-rose-900/60 bg-rose-950/40 px-4 py-3 text-sm text-rose-300"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={clearError}
                aria-label="বার্তাটি সরান"
                className="flex-shrink-0 rounded p-0.5 text-rose-400 transition-colors hover:text-rose-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {section === 'overview' && (
            <section className="space-y-6" aria-labelledby="overview-heading">
              <h2 id="overview-heading" className="text-sm font-semibold uppercase tracking-wider text-stone-500">
                সারসংক্ষেপ
              </h2>

              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  { label: 'মোট সদস্য', value: stats.total, tone: 'text-stone-100' },
                  { label: 'জীবিত', value: stats.living, tone: 'text-emerald-400' },
                  { label: 'প্রয়াত', value: stats.deceased, tone: 'text-stone-400' },
                  { label: 'পুরুষ', value: stats.generations, tone: 'text-teal-300' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-stone-800 bg-stone-950/60 p-5"
                  >
                    <div className={`text-3xl font-bold ${stat.tone}`}>{bn(stat.value)}</div>
                    <div className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={startCreate}
                  className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500"
                >
                  <UserPlus className="h-4 w-4" />
                  নতুন সদস্য যোগ করুন
                </button>
                <button
                  type="button"
                  onClick={() => go('members')}
                  className="flex items-center gap-2 rounded-lg border border-stone-800 px-4 py-2.5 text-sm font-medium text-stone-300 transition-colors hover:bg-stone-900"
                >
                  <Users className="h-4 w-4" />
                  সদস্য ব্যবস্থাপনা
                </button>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-stone-500">
                  সম্প্রতি যোগ করা হয়েছে
                </h3>
                <ul className="divide-y divide-stone-800/70 overflow-hidden rounded-xl border border-stone-800">
                  {[...members]
                    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                    .slice(0, 5)
                    .map((member) => (
                      <li
                        key={member.id}
                        className="flex items-center justify-between bg-stone-950/40 px-4 py-3"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className={`h-2.5 w-2.5 rounded-full ${
                              member.status === 'alive' ? 'bg-emerald-400' : 'bg-stone-500'
                            }`}
                          />
                          <span className="text-sm font-medium">{member.name}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => startEdit(member)}
                          className="text-xs font-semibold text-emerald-500 transition-colors hover:text-emerald-300"
                        >
                          সম্পাদনা
                        </button>
                      </li>
                    ))}
                  {members.length === 0 && (
                    <li className="px-4 py-8 text-center text-sm text-stone-500">
                      বংশতালিকা এখনো খালি।
                    </li>
                  )}
                </ul>
              </div>
            </section>
          )}

          {section === 'members' && (
            <section className="space-y-5" aria-labelledby="members-heading">
              <div className="flex items-center justify-between gap-4">
                <h2 id="members-heading" className="text-sm font-semibold uppercase tracking-wider text-stone-500">
                  মোট {bn(members.length)} জন সদস্য
                </h2>
                <button
                  type="button"
                  onClick={startCreate}
                  className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  নতুন সদস্য
                </button>
              </div>

              <MemberTable members={members} onEdit={startEdit} onDelete={setPendingDelete} />
            </section>
          )}

          {section === 'edit' && (
            <section className="space-y-5" aria-labelledby="edit-heading">
              <div>
                <h2 id="edit-heading" className="text-lg font-bold">
                  {editing ? `${editing.name} — তথ্য সম্পাদনা` : 'নতুন সদস্য যোগ করুন'}
                </h2>
                <p className="mt-1 text-xs text-stone-500">
                  {editing
                    ? 'সংরক্ষণ করার সঙ্গে সঙ্গেই গাছে পরিবর্তন দেখা যাবে।'
                    : 'প্রত্যেক সদস্য একেকটি শাখা — জীবিত হলে পাতায় ভরা, প্রয়াত হলে পত্রহীন।'}
                </p>
              </div>

              <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-6">
                <MemberForm
                  key={editing?.id ?? 'new'}
                  members={members}
                  editing={editing}
                  onSubmit={handleSubmit}
                  onCancel={() => go(members.length ? 'members' : 'overview')}
                />
              </div>
            </section>
          )}

          {section === 'data' && (
            <section className="space-y-5" aria-labelledby="data-heading">
              <h2 id="data-heading" className="text-sm font-semibold uppercase tracking-wider text-stone-500">
                তথ্য ও ব্যাকআপ
              </h2>
              <DataTools members={members} isSaving={isSaving} onImport={replaceAll} />
            </section>
          )}
        </main>
      </div>

      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            className="w-full max-w-md rounded-xl border border-stone-800 bg-stone-950 p-6 shadow-2xl"
          >
            <h2 id="delete-title" className="text-base font-bold text-stone-100">
              {pendingDelete.name}-কে সরিয়ে দেবেন?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-400">
              এই শাখাটি গাছ থেকে কেটে ফেলা হবে। তাঁর সন্তানেরা{' '}
              {pendingDelete.parentId
                ? `${members.find((m) => m.id === pendingDelete.parentId)?.name ?? 'তাঁদের দাদার'}-এর`
                : 'মূল কাণ্ডের'}{' '}
              সঙ্গে যুক্ত হয়ে যাবে, কেউ হারিয়ে যাবে না।
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="rounded-lg border border-stone-800 px-4 py-2 text-sm font-medium text-stone-300 transition-colors hover:bg-stone-900"
              >
                থাক
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={async () => {
                  const target = pendingDelete;
                  const removed = await deleteMember(target.id);
                  setPendingDelete(null);
                  if (!removed) return;

                  announce(`${target.name}-কে সরিয়ে দেওয়া হয়েছে।`);
                  if (editingId === target.id) go('members');
                }}
                className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSaving ? 'সরানো হচ্ছে…' : 'সরিয়ে দিন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
