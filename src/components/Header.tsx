'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { TreeStats } from '../lib/types';
import { Search, LayoutGrid, Leaf, SlidersHorizontal, TreePine } from 'lucide-react';
import { bn } from '../lib/bangla';

interface HeaderProps {
  stats: TreeStats;
  viewMode: 'tree' | 'chart';
  onToggleViewMode: (mode: 'tree' | 'chart') => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export default function Header({
  stats,
  viewMode,
  onToggleViewMode,
  searchQuery,
  onSearchChange,
}: HeaderProps) {
  return (
    <header className="w-full bg-slate-950/90 border-b border-slate-800/80 backdrop-blur-md px-6 py-4 sticky top-0 z-40">
      {/*
       * `flex-wrap` is the safety net: the hidden/narrowed pieces below are
       * tuned to fit the md–lg range, but that budget is brittle (longer
       * names, browser zoom, font substitution). If a row genuinely doesn't
       * fit, wrapping to a second line keeps everything reachable instead of
       * silently clipping it off-screen — the failure mode this replaces.
       */}
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:flex-wrap items-center justify-between gap-4">

        {/* Logo & Title */}
        <div className="flex items-center space-x-3 w-full md:w-auto">
          <Image
            src="/logo.svg"
            alt="দৌলতপাড়া"
            width={44}
            height={44}
            priority
            className="flex-shrink-0 rounded-2xl shadow-lg shadow-emerald-950/50"
          />
          <div>
            <h1 className="text-xl font-black tracking-tight text-white flex items-center gap-2">
              <span>দৌলতপাড়া</span>
              <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800">
                পুরুষানুক্রম
              </span>
            </h1>
            {/*
             * Hidden specifically in the md range: at that width the header is
             * already a single row (md:flex-row) with the search box, view
             * toggle and admin link competing for space, and this line is the
             * first thing that can go without losing function. It comes back
             * once lg has room for everything at once.
             */}
            <p className="text-xs text-slate-400 md:hidden lg:block">
              শাখা-প্রশাখায় পরিবারের ইতিহাস ও স্মৃতি
            </p>
          </div>
        </div>

        {/* Live Tree Stats — same reasoning as the subtitle above: dropped
            only in the cramped single-row md range, not on mobile or lg+. */}
        <div className="flex items-center gap-3 bg-slate-900/80 border border-slate-800 px-4 py-2 rounded-2xl md:hidden lg:flex">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <span className="text-slate-400">মোট:</span>
            <span className="text-slate-100">{bn(stats.total)}</span>
          </div>
          <div className="h-3 w-px bg-slate-800" />

          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400" title="জীবিত সদস্য">
            <Leaf className="w-3.5 h-3.5 fill-emerald-500/20" />
            <span>জীবিত:</span>
            <span className="text-emerald-300">{bn(stats.aliveCount)}</span>
          </div>
          <div className="h-3 w-px bg-slate-800" />

          <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-400" title="প্রয়াত সদস্য">
            <Leaf className="w-3.5 h-3.5 fill-stone-500/20" />
            <span>প্রয়াত:</span>
            <span className="text-stone-300">{bn(stats.deceasedCount)}</span>
          </div>
        </div>

        {/* Right Section: Search & Admin Trigger */}
        <div className="flex items-center gap-2 w-full md:w-auto justify-end lg:gap-3">
          {/* Search Bar — narrower in the cramped md range than at lg+. */}
          <div className="relative flex-1 md:w-36 lg:w-48 xl:w-56">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="সদস্য খুঁজুন..."
              aria-label="সদস্য খুঁজুন"
              className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          {/* View Mode Toggle */}
          <div className="flex bg-slate-900 border border-slate-800 p-1 rounded-xl">
            <button
              onClick={() => onToggleViewMode('tree')}
              className={`p-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                viewMode === 'tree'
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-600/50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="গাছের রূপে দেখুন"
            >
              <TreePine className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">গাছ</span>
            </button>
            <button
              onClick={() => onToggleViewMode('chart')}
              className={`p-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                viewMode === 'chart'
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-600/50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="পুরুষ অনুযায়ী তালিকা"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">তালিকা</span>
            </button>
          </div>

          {/* Admin lives on its own route rather than in a modal. */}
          <Link
            href="/admin"
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-950/40 transition-all hover:from-emerald-500 hover:to-teal-500"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>ব্যবস্থাপনা</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
