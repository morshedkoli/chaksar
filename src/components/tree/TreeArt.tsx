import React, { useMemo } from 'react';
import { TreeLayout } from '../../lib/treeLayout';
import { ribbonFromRibs } from '../../lib/strand';
import { progressAt, limbWindow, foliageWindow, TRUNK_GROW_MS, ROOT_GROW_MS } from '../../lib/useGrowthClock';
import MemberFoliage from './MemberFoliage';
import { DEAD_WOOD } from '../../lib/foliage';

interface TreeArtProps {
  layout: TreeLayout;
  elapsed: number;
  selectedMemberId?: string | null;
  highlightedIds: Set<string>;
  dimUnmatched: boolean;
}

export default function TreeArt({
  layout,
  elapsed,
  selectedMemberId,
  highlightedIds,
  dimUnmatched,
}: TreeArtProps) {
  const { bounds, trunk, nodes } = layout;
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;

  const rootProgress = progressAt(elapsed, { start: 0, duration: ROOT_GROW_MS });
  const trunkProgress = progressAt(elapsed, { start: 160, duration: TRUNK_GROW_MS - 160 });

  const trunkPath = ribbonFromRibs(trunk.ribs, trunkProgress);

  const orderedNodes = useMemo(() => [...nodes].sort((a, b) => a.depth - b.depth), [nodes]);
  const deadNodes = useMemo(() => nodes.filter((n) => n.member.status !== 'alive'), [nodes]);

  // Bark grain follows the trunk's own wander instead of running dead straight.
  const barkLines = useMemo(() => {
    const lines: string[] = [];
    const count = 9;
    for (let k = 0; k < count; k++) {
      const offset = (k / (count - 1) - 0.5) * 1.7;
      const points = trunk.ribs.map((rib, i) => {
        const prev = trunk.ribs[Math.max(0, i - 1)];
        const next = trunk.ribs[Math.min(trunk.ribs.length - 1, i + 1)];
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        return `${(rib.x + (-dy / len) * rib.w * offset).toFixed(2)} ${(
          rib.y +
          (dx / len) * rib.w * offset
        ).toFixed(2)}`;
      });
      lines.push(`M ${points.join(' L ')}`);
    }
    return lines;
  }, [trunk.ribs]);

  const isFocused = (id: string) => selectedMemberId === id || highlightedIds.has(id);

  const limbPaths = orderedNodes.map((node) => ({
    id: node.member.id,
    d: ribbonFromRibs(node.ribs, progressAt(elapsed, limbWindow(node.depth, node.seed))),
  }));

  // Every wood surface, so texture and shading can be clipped to the whole
  // silhouette. Clipping them to the trunk alone makes any limb crossing it
  // show up as an untextured cut-out — a joint by another name.
  const woodClipPaths = [
    ...trunk.surfaceRoots.map((ribs) => ribbonFromRibs(ribs, rootProgress)),
    ...trunk.buttresses.map((ribs) => ribbonFromRibs(ribs, rootProgress)),
    trunkPath,
    ...limbPaths.map((limb) => limb.d),
  ].filter(Boolean);

  return (
    <svg
      className="absolute pointer-events-none"
      style={{ left: bounds.minX, top: bounds.minY, width, height }}
      viewBox={`${bounds.minX} ${bounds.minY} ${width} ${height}`}
      aria-hidden="true"
    >
      <defs>
        {/*
         * One bark paint for every piece of wood — trunk, roots, limbs, twigs.
         * Because it is userSpaceOnUse it is positional, so separate overlapping
         * shapes are coloured identically where they meet and the joins vanish.
         */}
        <linearGradient
          id="bark"
          gradientUnits="userSpaceOnUse"
          x1={0}
          y1={bounds.maxY}
          x2={0}
          y2={bounds.minY}
        >
          <stop offset="0%" stopColor="#241a10" />
          <stop offset="35%" stopColor="#3b2c1c" />
          <stop offset="70%" stopColor="#4a3925" />
          <stop offset="100%" stopColor="#5b5730" />
        </linearGradient>

        {/*
         * Dead limbs are tinted rather than repainted: the grey fades up from
         * fully transparent at the fork, so the bark underneath shows through
         * exactly where the branch meets its parent and no seam can appear.
         */}
        {deadNodes.map((node) => (
          <linearGradient
            key={`dead-grad-${node.member.id}`}
            id={`dead-${node.member.id}`}
            gradientUnits="userSpaceOnUse"
            x1={node.startX}
            y1={node.startY}
            x2={node.endX}
            y2={node.endY}
          >
            <stop offset="0%" stopColor={DEAD_WOOD} stopOpacity={0} />
            <stop offset="38%" stopColor={DEAD_WOOD} stopOpacity={0.72} />
            <stop offset="100%" stopColor={DEAD_WOOD} stopOpacity={1} />
          </linearGradient>
        ))}

        <radialGradient id="groundPool" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#12301d" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#12301d" stopOpacity="0" />
        </radialGradient>

        <filter id="woodShadow" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="5" stdDeviation="7" floodColor="#000" floodOpacity="0.5" />
        </filter>

        <filter id="canopyBlur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="9" />
        </filter>

        {/* Horizontal shade with no hard edge, for trunk roundness. */}
        {/* Outermost stops are fully transparent so the shading dies away
            outside the trunk instead of darkening the whole right-hand side. */}
        <linearGradient
          id="trunkShade"
          gradientUnits="userSpaceOnUse"
          x1={trunk.baseX - trunk.baseWidth * 0.75}
          y1={0}
          x2={trunk.baseX + trunk.baseWidth * 0.75}
          y2={0}
        >
          <stop offset="0%" stopColor="#0d0904" stopOpacity={0} />
          <stop offset="18%" stopColor="#0d0904" stopOpacity={0.26} />
          <stop offset="48%" stopColor="#0d0904" stopOpacity={0} />
          <stop offset="86%" stopColor="#0d0904" stopOpacity={0.42} />
          <stop offset="100%" stopColor="#0d0904" stopOpacity={0} />
        </linearGradient>

        {/*
         * Trunk texture fades out before the trunk tip. Without this the grain
         * would stop dead where the limbs take over, drawing a hard line across
         * the fork — the very seam the single-surface wood layer removes.
         */}
        <linearGradient
          id="trunkTextureFade"
          gradientUnits="userSpaceOnUse"
          x1={0}
          y1={trunk.baseY}
          x2={0}
          y2={trunk.crownY}
        >
          <stop offset="0%" stopColor="#fff" stopOpacity={1} />
          <stop offset="45%" stopColor="#fff" stopOpacity={0.75} />
          <stop offset="100%" stopColor="#fff" stopOpacity={0} />
        </linearGradient>

        <mask id="trunkTextureMask" maskUnits="userSpaceOnUse">
          <rect
            x={trunk.baseX - trunk.baseWidth}
            y={trunk.crownY - 40}
            width={trunk.baseWidth * 2}
            height={trunk.baseY - trunk.crownY + 80}
            fill="url(#trunkTextureFade)"
          />
        </mask>

        <clipPath id="woodClip">
          {woodClipPaths.map((d, i) => (
            <path key={`wood-clip-${i}`} d={d} />
          ))}
        </clipPath>
      </defs>

      <ellipse
        cx={trunk.baseX}
        cy={bounds.maxY - 22}
        rx={trunk.baseWidth * 2.6}
        ry={trunk.baseWidth * 0.5}
        fill="url(#groundPool)"
        opacity={rootProgress}
      />

      {/*
       * Every structural piece of wood lives in this one group: a single fill,
       * no strokes, and one shadow for the whole silhouette. Separate groups
       * would cast shadows onto each other and outline every overlap.
       */}
      <g filter="url(#woodShadow)" fill="url(#bark)" stroke="none">
        {trunk.surfaceRoots.map((ribs, index) => (
          <path key={`surface-root-${index}`} d={ribbonFromRibs(ribs, rootProgress)} />
        ))}
        {trunk.buttresses.map((ribs, index) => (
          <path key={`buttress-${index}`} d={ribbonFromRibs(ribs, rootProgress)} />
        ))}

        <path d={trunkPath} />

        {limbPaths.map((limb) =>
          limb.d ? (
            <path
              key={`limb-${limb.id}`}
              d={limb.d}
              opacity={dimUnmatched && !isFocused(limb.id) ? 0.32 : 1}
            />
          ) : null
        )}

        {/* Texture and shading go on last, clipped to the entire wood surface,
            so they flow across trunk and limbs as one continuous material. */}
        <g clipPath="url(#woodClip)" mask="url(#trunkTextureMask)">
          <g opacity={0.2}>
            {barkLines.map((d, i) => (
              <path
                key={`bark-${i}`}
                d={d}
                fill="none"
                stroke={i % 2 === 0 ? '#100a05' : '#7a5c39'}
                strokeWidth={i % 3 === 0 ? 1.8 : 1}
                strokeLinecap="round"
              />
            ))}
          </g>
          <rect
            x={trunk.baseX - trunk.baseWidth * 1.2}
            y={trunk.crownY - 60}
            width={trunk.baseWidth * 2.4}
            height={trunk.baseY - trunk.crownY + 120}
            fill="url(#trunkShade)"
          />
        </g>
      </g>

      {/* Dead-wood tint, faded in from each fork. */}
      <g stroke="none">
        {deadNodes.map((node) => {
          const t = progressAt(elapsed, limbWindow(node.depth, node.seed));
          if (t <= 0) return null;
          return (
            <path
              key={`dead-${node.member.id}`}
              d={ribbonFromRibs(node.ribs, t)}
              fill={`url(#dead-${node.member.id})`}
              opacity={dimUnmatched && !isFocused(node.member.id) ? 0.32 : 1}
            />
          );
        })}
      </g>

      {/* Focus highlight as a glow, never an outline — an outline at the fork
          would reinstate exactly the seam this layout removes. */}
      <g stroke="none">
        {orderedNodes.map((node) => {
          if (!isFocused(node.member.id)) return null;
          const t = progressAt(elapsed, limbWindow(node.depth, node.seed));
          if (t <= 0) return null;
          const alive = node.member.status === 'alive';
          return (
            <path
              key={`focus-${node.member.id}`}
              d={ribbonFromRibs(node.ribs, t)}
              fill={alive ? '#34d399' : '#f59e0b'}
              opacity={0.22}
              style={{ filter: `drop-shadow(0 0 8px ${alive ? '#34d399' : '#f59e0b'})` }}
            />
          );
        })}
      </g>

      {/* Twigs and leaves. Static geometry, revealed by CSS on a delay. */}
      {nodes.map((node) => (
        <MemberFoliage
          key={`foliage-${node.member.id}`}
          node={node}
          bounds={bounds}
          delayMs={foliageWindow(node.depth, node.seed).start}
          dim={dimUnmatched && !isFocused(node.member.id)}
          focused={isFocused(node.member.id)}
        />
      ))}

      {/* Leader lines for name plates nudged off their branch tip. */}
      <g>
        {nodes.map((node) => {
          const shown = progressAt(elapsed, foliageWindow(node.depth, node.seed));
          const distance = Math.hypot(node.labelX - node.endX, node.labelY - node.endY);
          if (shown <= 0 || distance < 8) return null;

          return (
            <line
              key={`leader-${node.member.id}`}
              x1={node.endX}
              y1={node.endY}
              x2={node.labelX}
              y2={node.labelY}
              stroke={node.member.status === 'alive' ? '#34d399' : '#a8a29e'}
              strokeWidth={1}
              strokeDasharray="3 3"
              opacity={0.35 * shown}
            />
          );
        })}
      </g>
    </svg>
  );
}
