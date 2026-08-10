import React from 'react';
import { FamilyMember } from '../../lib/types';
import { LayoutNode } from '../../lib/treeLayout';
import { bn } from '../../lib/bangla';

interface MemberLabelProps {
  node: LayoutNode;
  isSelected: boolean;
  isHighlighted: boolean;
  isDimmed: boolean;
  /** 0..1 reveal, matched to the branch this plate belongs to. */
  reveal: number;
  onSelect: (member: FamilyMember) => void;
}

export default function MemberLabel({
  node,
  isSelected,
  isHighlighted,
  isDimmed,
  reveal,
  onSelect,
}: MemberLabelProps) {
  if (reveal <= 0) return null;

  const isAlive = node.member.status === 'alive';

  return (
    <button
      type="button"
      data-tree-interactive
      onClick={() => onSelect(node.member)}
      title={node.member.relationTitle ?? node.member.name}
      className={`group absolute flex items-center gap-2 rounded-full border py-1 pl-1.5 pr-2.5 shadow-lg backdrop-blur-sm transition-[border-color,background-color] duration-200 ${
        isSelected
          ? 'border-emerald-300 bg-stone-900 ring-2 ring-emerald-400/60'
          : isHighlighted
            ? 'border-amber-300 bg-stone-900 ring-2 ring-amber-300/60'
            : isAlive
              ? 'border-emerald-800/70 bg-stone-950/85 hover:border-emerald-500'
              : 'border-stone-700/70 bg-stone-950/85 hover:border-amber-600'
      }`}
      style={{
        left: node.labelX,
        top: node.labelY,
        transform: `translate(-50%, -50%) scale(${(isSelected || isHighlighted ? 1.1 : 1) * reveal})`,
        opacity: (isDimmed ? 0.3 : 1) * reveal,
        zIndex: isSelected || isHighlighted ? 40 : 20,
      }}
    >
      <span
        aria-hidden="true"
        className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${
          isAlive ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-stone-500 ring-1 ring-stone-400/50'
        }`}
      />
      <span
        className={`whitespace-nowrap text-[11px] font-semibold leading-none tracking-wide ${
          isAlive ? 'text-emerald-50' : 'text-stone-400'
        }`}
      >
        {node.member.name}
      </span>
      <span
        className={`whitespace-nowrap text-[9px] leading-none ${
          isAlive ? 'text-emerald-500/80' : 'text-stone-500'
        }`}
      >
        {bn(node.member.birthYear) || '?'}
        {isAlive ? '–' : `–${bn(node.member.deathYear) || '?'}`}
      </span>
    </button>
  );
}
