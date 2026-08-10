'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Header from './Header';
import TreeCanvas from './TreeCanvas';
import HierarchyView from './HierarchyView';
import MemberSidebar from './MemberSidebar';
import { FamilyMember, TreeStats } from '../lib/types';

interface TreeExplorerProps {
  /** The whole tree, read from MongoDB by the page that renders this. */
  members: FamilyMember[];
}

/**
 * The reader-facing tree. Read-only, so it takes its members as a prop rather
 * than going through the store — every edit happens in the admin area.
 */
export default function TreeExplorer({ members }: TreeExplorerProps) {
  const router = useRouter();

  const [viewMode, setViewMode] = useState<'tree' | 'chart'>('tree');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const stats: TreeStats = useMemo(() => {
    const aliveCount = members.filter((m) => m.status === 'alive').length;
    return {
      total: members.length,
      aliveCount,
      deceasedCount: members.length - aliveCount,
      generationsCount: members.reduce((max, m) => Math.max(max, m.generation), 0) + 1,
    };
  }, [members]);

  // Holding the id rather than the member keeps the open card in step with the
  // data if the tree is re-rendered with fresher members.
  const selected = selectedId ? (members.find((m) => m.id === selectedId) ?? null) : null;

  return (
    <main className="flex h-screen w-screen flex-col overflow-hidden bg-[#0b0f0c] text-stone-100">
      <Header
        stats={stats}
        viewMode={viewMode}
        onToggleViewMode={setViewMode}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <div className="relative flex-1 overflow-hidden">
        {viewMode === 'tree' ? (
          <TreeCanvas
            members={members}
            onSelectMember={(member) => setSelectedId(member.id)}
            searchQuery={searchQuery}
            selectedMemberId={selected?.id ?? null}
          />
        ) : (
          <HierarchyView members={members} onSelectMember={(member) => setSelectedId(member.id)} />
        )}

        {/* Overlays the canvas area, below the header, so the tree stays visible. */}
        <MemberSidebar
          member={selected}
          allMembers={members}
          onClose={() => setSelectedId(null)}
          onSelectMember={(member) => setSelectedId(member.id)}
          onEditMember={(member) => {
            setSelectedId(null);
            router.push(`/admin?edit=${member.id}`);
          }}
        />
      </div>
    </main>
  );
}
