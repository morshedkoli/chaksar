'use client';

import React, { useMemo, useState } from 'react';
import { Edit2, Trash2, Search, ArrowUpDown } from 'lucide-react';
import { FamilyMember } from '../../lib/types';
import { bn } from '../../lib/bangla';

interface MemberTableProps {
  members: FamilyMember[];
  onEdit: (member: FamilyMember) => void;
  onDelete: (member: FamilyMember) => void;
}

type SortKey = 'name' | 'generation' | 'birthYear';

export default function MemberTable({ members, onEdit, onDelete }: MemberTableProps) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('generation');
  const [ascending, setAscending] = useState(true);

  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const childCount = useMemo(() => {
    const counts = new Map<string, number>();
    members.forEach((m) => {
      if (m.parentId) counts.set(m.parentId, (counts.get(m.parentId) ?? 0) + 1);
    });
    return counts;
  }, [members]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = needle
      ? members.filter(
          (m) =>
            m.name.toLowerCase().includes(needle) ||
            (m.relationTitle ?? '').toLowerCase().includes(needle)
        )
      : members;

    const direction = ascending ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortKey === 'name') return a.name.localeCompare(b.name) * direction;
      if (sortKey === 'birthYear') {
        return (Number(a.birthYear ?? 0) - Number(b.birthYear ?? 0)) * direction;
      }
      return (a.generation - b.generation || a.name.localeCompare(b.name)) * direction;
    });
  }, [members, query, sortKey, ascending]);

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) setAscending((prev) => !prev);
    else {
      setSortKey(key);
      setAscending(true);
    }
  };

  const header = (key: SortKey, text: string) => (
    <button
      type="button"
      onClick={() => toggleSort(key)}
      className={`flex items-center gap-1.5 transition-colors hover:text-stone-200 ${
        sortKey === key ? 'text-emerald-400' : ''
      }`}
    >
      {text}
      <ArrowUpDown className="h-3 w-3" />
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-600" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="নাম বা পরিচয় দিয়ে খুঁজুন…"
          aria-label="সদস্য খুঁজুন"
          className="w-full rounded-lg border border-stone-800 bg-stone-950 py-2.5 pl-10 pr-3 text-sm text-stone-100 placeholder:text-stone-600 focus:border-emerald-600 focus:outline-none"
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-stone-800">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-stone-800 bg-stone-950/80 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                <th scope="col" className="px-4 py-3">{header('name', 'সদস্য')}</th>
                <th scope="col" className="px-4 py-3">{header('birthYear', 'জীবনকাল')}</th>
                <th scope="col" className="px-4 py-3">বাবা</th>
                <th scope="col" className="px-4 py-3">{header('generation', 'পুরুষ')}</th>
                <th scope="col" className="px-4 py-3 text-right">কাজ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/70">
              {visible.map((member) => {
                const alive = member.status === 'alive';
                const parent = member.parentId ? byId.get(member.parentId) : undefined;
                const kids = childCount.get(member.id) ?? 0;

                return (
                  <tr key={member.id} className="bg-stone-950/40 transition-colors hover:bg-stone-900/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span
                          aria-hidden="true"
                          className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${
                            alive ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-stone-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-stone-100">{member.name}</div>
                          <div className="truncate text-xs text-stone-500">
                            {member.relationTitle ?? (alive ? 'জীবিত' : 'প্রয়াত')}
                            {kids > 0 && ` · ${bn(kids)} জন সন্তান`}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-stone-400">
                      {bn(member.birthYear) || '?'}
                      {alive ? ' – বর্তমান' : ` – ${bn(member.deathYear) || '?'}`}
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-400">
                      {parent ? parent.name : <span className="text-emerald-600">মূল পুরুষ</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-400">{bn(member.generation)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(member)}
                          aria-label={`${member.name}-এর তথ্য সম্পাদনা`}
                          className="rounded-lg p-2 text-stone-500 transition-colors hover:bg-stone-800 hover:text-emerald-400"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(member)}
                          aria-label={`${member.name}-কে সরিয়ে দিন`}
                          className="rounded-lg p-2 text-stone-500 transition-colors hover:bg-stone-800 hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {visible.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-stone-500">
                    {members.length === 0
                      ? 'এখনো কোনো সদস্য নেই। গাছ রোপণ করতে প্রথম জনকে যোগ করুন।'
                      : `“${query}” — এর সঙ্গে কিছু মেলেনি।`}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
