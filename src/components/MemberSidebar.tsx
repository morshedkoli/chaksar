'use client';

import React, { useEffect } from 'react';
import { X, Calendar, Leaf, BookOpen, Layers, Pencil, ArrowUpRight } from 'lucide-react';
import { FamilyMember } from '../lib/types';
import { bn } from '../lib/bangla';

interface MemberSidebarProps {
  member: FamilyMember | null;
  allMembers: FamilyMember[];
  onClose: () => void;
  onSelectMember: (member: FamilyMember) => void;
  onEditMember: (member: FamilyMember) => void;
}

/**
 * Details for the selected branch, as a panel rather than a modal.
 *
 * There is deliberately no backdrop: the tree stays visible and clickable
 * behind it, so selecting another branch swaps this content in place. The panel
 * overlays rather than resizing the canvas, which would otherwise trigger a
 * re-fit and throw away whatever the reader had panned or zoomed to.
 */
export default function MemberSidebar({
  member,
  allMembers,
  onClose,
  onSelectMember,
  onEditMember,
}: MemberSidebarProps) {
  useEffect(() => {
    if (!member) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [member, onClose]);

  if (!member) return null;

  const isAlive = member.status === 'alive';
  const parent = member.parentId ? allMembers.find((m) => m.id === member.parentId) : null;
  const children = allMembers.filter((m) => m.parentId === member.id);

  const accent = isAlive ? 'text-emerald-400' : 'text-stone-400';
  const dot = (alive: boolean) =>
    `h-2.5 w-2.5 flex-shrink-0 rounded-full ${
      alive ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-stone-500'
    }`;

  return (
    <aside
      aria-label={`${member.name} — বিস্তারিত`}
      className="animate-slide-in-right absolute right-0 top-0 z-40 flex h-full w-[min(360px,100%)] flex-col border-l border-stone-800 bg-stone-950/95 shadow-[-16px_0_40px_rgba(0,0,0,0.55)] backdrop-blur-md"
    >
      <header
        className={`relative border-b px-5 pb-5 pt-4 ${
          isAlive
            ? 'border-emerald-900/60 bg-gradient-to-br from-emerald-950/80 to-stone-950'
            : 'border-stone-800 bg-gradient-to-br from-stone-900/80 to-stone-950'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              aria-hidden="true"
              className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-lg font-bold ${
                isAlive
                  ? 'bg-emerald-800/70 text-emerald-100 ring-1 ring-emerald-600/60'
                  : 'bg-stone-800 text-stone-300 ring-1 ring-stone-600/60'
              }`}
            >
              {member.name.charAt(0)}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-stone-50">{member.name}</h2>
              <p className={`mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold ${accent}`}>
                <Leaf className="h-3 w-3" />
                {isAlive ? 'জীবিত — পাতায় ভরা শাখা' : 'প্রয়াত — পত্রহীন শাখা'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="flex-shrink-0 rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-stone-800 hover:text-stone-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onEditMember(member)}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-stone-700 bg-stone-900/80 py-2 text-xs font-semibold text-stone-200 transition-colors hover:border-emerald-700 hover:text-emerald-300"
        >
          <Pencil className="h-3.5 w-3.5" />
          তথ্য সম্পাদনা করুন
        </button>
      </header>

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-stone-800 bg-stone-900/50 p-3">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
              <Calendar className="h-3 w-3 text-emerald-500" />
              জীবনকাল
            </span>
            <p className="mt-1 text-sm font-semibold text-stone-200">
              {bn(member.birthYear) || '?'}
              {isAlive ? ' – বর্তমান' : ` – ${bn(member.deathYear) || '?'}`}
            </p>
          </div>

          <div className="rounded-xl border border-stone-800 bg-stone-900/50 p-3">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
              <Layers className="h-3 w-3 text-teal-500" />
              পরিচয়
            </span>
            <p className="mt-1 truncate text-sm font-semibold text-stone-200">
              {member.relationTitle ?? `${bn(member.generation)} নম্বর পুরুষ`}
            </p>
          </div>
        </div>

        <section>
          <h3 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
            <BookOpen className="h-3 w-3 text-emerald-500" />
            জীবন ও স্মৃতি
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-stone-400">
            {member.bio ?? <span className="text-stone-600">এখনো কিছু লেখা হয়নি।</span>}
          </p>
        </section>

        {parent && (
          <section>
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
              বাবা
            </h3>
            <button
              type="button"
              onClick={() => onSelectMember(parent)}
              className="group mt-2 flex w-full items-center justify-between gap-3 rounded-xl border border-stone-800 bg-stone-900/50 p-3 text-left transition-colors hover:border-emerald-800 hover:bg-stone-900"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden="true" className={dot(parent.status === 'alive')} />
                <span className="truncate text-sm font-medium text-stone-200">{parent.name}</span>
              </span>
              <ArrowUpRight className="h-4 w-4 flex-shrink-0 text-stone-600 transition-colors group-hover:text-emerald-400" />
            </button>
          </section>
        )}

        {children.length > 0 && (
          <section>
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
              সন্তান ({bn(children.length)})
            </h3>
            <ul className="mt-2 space-y-1.5">
              {children.map((child) => (
                <li key={child.id}>
                  <button
                    type="button"
                    onClick={() => onSelectMember(child)}
                    className="group flex w-full items-center justify-between gap-3 rounded-xl border border-stone-800 bg-stone-900/50 p-2.5 text-left transition-colors hover:border-emerald-800 hover:bg-stone-900"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span aria-hidden="true" className={dot(child.status === 'alive')} />
                      <span className="truncate text-xs font-medium text-stone-200">
                        {child.name}
                      </span>
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 flex-shrink-0 text-stone-600 transition-colors group-hover:text-emerald-400" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {!parent && children.length === 0 && (
          <p className="rounded-xl border border-dashed border-stone-800 p-4 text-center text-xs text-stone-600">
            এই শাখাটি একা — বাবা বা সন্তানের কোনো তথ্য নেই।
          </p>
        )}
      </div>
    </aside>
  );
}
