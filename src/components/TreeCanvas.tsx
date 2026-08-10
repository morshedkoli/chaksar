'use client';

import React, { useMemo } from 'react';
import { ZoomIn, ZoomOut, Maximize2, RotateCcw } from 'lucide-react';
import { FamilyMember } from '../lib/types';
import { calculateTreeLayout } from '../lib/treeLayout';
import { useTreeViewport } from '../lib/useTreeViewport';
import {
  useGrowthClock,
  totalGrowthDuration,
  progressAt,
  foliageWindow,
} from '../lib/useGrowthClock';
import TreeArt from './tree/TreeArt';
import MemberLabel from './tree/MemberLabel';
import { bn } from '../lib/bangla';

interface TreeCanvasProps {
  members: FamilyMember[];
  onSelectMember: (member: FamilyMember) => void;
  searchQuery?: string;
  selectedMemberId?: string | null;
}

const CANVAS_WIDTH = 1600;
const CANVAS_HEIGHT = 1100;

export default function TreeCanvas({
  members,
  onSelectMember,
  searchQuery = '',
  selectedMemberId = null,
}: TreeCanvasProps) {
  const layout = useMemo(
    () => calculateTreeLayout(members, CANVAS_WIDTH, CANVAS_HEIGHT),
    [members]
  );

  const root = useMemo(
    () => ({ x: layout.trunk.baseX, y: layout.trunk.baseY }),
    [layout.trunk.baseX, layout.trunk.baseY]
  );
  const { containerRef, viewport, isDragging, fitToBounds, zoomBy, onPointerDown } =
    useTreeViewport(layout.bounds, root);

  // Regrow when the family itself changes, but not when a member is merely
  // edited or selected — replaying the whole animation on every edit is noise.
  const [growthKey, setGrowthKey] = React.useState(0);
  const membershipKey = useMemo(
    () => members.map((m) => m.id).sort().join('|'),
    [members]
  );

  const duration = totalGrowthDuration(layout.maxDepth);
  const elapsed = useGrowthClock(duration, `${membershipKey}#${growthKey}`);

  const highlightedIds = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return new Set<string>();
    return new Set(
      members.filter((m) => m.name.toLowerCase().includes(query)).map((m) => m.id)
    );
  }, [members, searchQuery]);

  const dimUnmatched = searchQuery.trim().length > 0;

  return (
    <div
      ref={containerRef}
      onPointerDown={onPointerDown}
      className={`relative h-full min-h-[600px] w-full select-none overflow-hidden bg-[#0b0f0c] ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* Atmosphere: horizon glow behind the tree, plus a soft ground pool. */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_100%,#16261c_0%,#0d1410_45%,#070a08_100%)]" />

      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})` }}
      >
        {/* Remount on replay so the CSS-driven foliage reveal restarts too. */}
        <TreeArt
          key={`${membershipKey}#${growthKey}`}
          layout={layout}
          elapsed={elapsed}
          selectedMemberId={selectedMemberId}
          highlightedIds={highlightedIds}
          dimUnmatched={dimUnmatched}
        />

        {layout.nodes.map((node) => (
          <MemberLabel
            key={node.member.id}
            node={node}
            reveal={progressAt(elapsed, foliageWindow(node.depth, node.seed))}
            isSelected={selectedMemberId === node.member.id}
            isHighlighted={highlightedIds.has(node.member.id)}
            isDimmed={dimUnmatched && !highlightedIds.has(node.member.id)}
            onSelect={onSelectMember}
          />
        ))}
      </div>

      {members.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <p className="rounded-full border border-stone-800 bg-stone-950/80 px-5 py-2 text-sm text-stone-400">
            এখনো কোনো সদস্য নেই — প্রথম শাখা রোপণ করতে ব্যবস্থাপনায় যান।
          </p>
        </div>
      )}

      {/*
       * Legend and viewport controls share one bottom-anchored container so
       * they can never collide. On a narrow phone there isn't room for both
       * in their own screen corner — the two-corner layout only fits from
       * `sm` up, where it matches the original design.
       */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-30 flex flex-col items-center gap-2 sm:inset-x-6 sm:bottom-6 sm:flex-row sm:items-end sm:justify-between">
        {/* Legend */}
        <div className="flex flex-col gap-2 rounded-xl border border-stone-800/80 bg-stone-950/80 px-4 py-3 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            <span className="text-[11px] font-medium text-emerald-100">জীবিত — পাতায় ভরা শাখা</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full bg-stone-500 ring-1 ring-stone-400/50" />
            <span className="text-[11px] font-medium text-stone-400">প্রয়াত — পত্রহীন শাখা</span>
          </div>
        </div>

        {/* Viewport controls */}
        <div
          data-tree-interactive
          className="pointer-events-auto flex items-center gap-1 rounded-xl border border-stone-800/80 bg-stone-950/85 p-1.5 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setGrowthKey((n) => n + 1)}
            title="আবার বেড়ে ওঠা দেখুন"
            className="rounded-lg p-2 text-stone-400 transition-colors hover:bg-stone-800 hover:text-emerald-300"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <div className="mx-0.5 h-5 w-px bg-stone-800" />
          <button
            type="button"
            onClick={() => zoomBy(1.25)}
            title="বড় করে দেখুন"
            className="rounded-lg p-2 text-stone-400 transition-colors hover:bg-stone-800 hover:text-emerald-300"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => zoomBy(0.8)}
            title="ছোট করে দেখুন"
            className="rounded-lg p-2 text-stone-400 transition-colors hover:bg-stone-800 hover:text-emerald-300"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={fitToBounds}
            title="পুরো গাছ দেখুন"
            className="rounded-lg p-2 text-stone-400 transition-colors hover:bg-stone-800 hover:text-emerald-300"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
          <span className="px-2 text-[11px] text-stone-500">
            {bn(Math.round(viewport.zoom * 100))}%
          </span>
        </div>
      </div>
    </div>
  );
}
