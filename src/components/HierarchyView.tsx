'use client';

import React from 'react';
import { FamilyMember } from '../lib/types';
import { Leaf, ChevronRight } from 'lucide-react';
import { bn } from '../lib/bangla';

interface HierarchyViewProps {
  members: FamilyMember[];
  onSelectMember: (member: FamilyMember) => void;
}

export default function HierarchyView({ members, onSelectMember }: HierarchyViewProps) {
  // Group members by generation
  const generationMap = React.useMemo(() => {
    const map = new Map<number, FamilyMember[]>();
    members.forEach((m) => {
      const gen = m.generation || 0;
      if (!map.has(gen)) map.set(gen, []);
      map.get(gen)!.push(m);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a - b);
  }, [members]);

  return (
    <div className="w-full h-full min-h-[650px] bg-slate-950 p-4 sm:p-8 overflow-y-auto space-y-10">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="border-b border-slate-800 pb-4">
          <h3 className="text-lg sm:text-xl font-bold text-slate-100 flex items-center gap-2">
            <Leaf className="w-5 h-5 text-emerald-400" />
            <span>পুরুষ অনুযায়ী বংশতালিকা</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            মূল পুরুষ থেকে শুরু করে বর্তমান বংশধর পর্যন্ত সাজানো তালিকা।
          </p>
        </div>

        {generationMap.map(([genIndex, genMembers]) => (
          <div key={`gen-${genIndex}`} className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="bg-slate-900 border border-emerald-500/30 text-emerald-400 text-xs font-bold px-3 py-1 rounded-full">
                {genIndex === 0 ? 'মূল পুরুষ' : `${bn(genIndex)} নম্বর পুরুষ`}
              </span>
              <div className="h-px bg-slate-800 flex-1" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {genMembers.map((m) => {
                const isAlive = m.status === 'alive';
                const parent = m.parentId ? members.find((p) => p.id === m.parentId) : null;

                return (
                  <button
                    key={m.id}
                    onClick={() => onSelectMember(m)}
                    className={`group text-left p-4 rounded-2xl border transition-all duration-200 shadow-lg hover:scale-105 ${
                      isAlive
                        ? 'bg-slate-900/90 border-emerald-500/40 hover:border-emerald-400 shadow-emerald-950/30'
                        : 'bg-slate-950 border-amber-800/50 hover:border-amber-600 shadow-amber-950/20'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2.5">
                        <div
                          className={`w-3 h-3 rounded-full flex-shrink-0 ${
                            isAlive ? 'bg-emerald-500 shadow-sm shadow-emerald-500' : 'bg-amber-600'
                          }`}
                        />
                        <h4 className="font-bold text-slate-100 text-sm group-hover:text-emerald-300 transition-colors">
                          {m.name}
                        </h4>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 transition-colors" />
                    </div>

                    <p className="text-xs text-slate-400 mt-2">
                      {bn(m.birthYear) || 'অজানা'} –{' '}
                      {isAlive ? 'বর্তমান' : bn(m.deathYear) || 'প্রয়াত'}
                    </p>

                    {m.relationTitle && (
                      <span className="inline-block mt-2 text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-md">
                        {m.relationTitle}
                      </span>
                    )}

                    {parent && (
                      <p className="text-[11px] text-slate-500 mt-2 border-t border-slate-800/80 pt-2">
                        বাবা: {parent.name}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
