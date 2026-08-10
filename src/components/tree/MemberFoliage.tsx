import React, { useMemo } from 'react';
import { LayoutNode, LayoutBounds } from '../../lib/treeLayout';
import { ribbonFromRibs } from '../../lib/strand';
import { buildBranchFoliage, LEAF_TONE_COUNT, DEAD_WOOD } from '../../lib/foliage';

interface MemberFoliageProps {
  node: LayoutNode;
  bounds: LayoutBounds;
  /** Milliseconds from mount before this branch's foliage unfurls. */
  delayMs: number;
  dim: boolean;
  focused: boolean;
}

/** Unit leaf pointing along +x, stem at the origin. */
const LEAF_PATH = 'M 0 0 C 0.3 -0.34, 0.76 -0.28, 1 0 C 0.76 0.28, 0.3 0.34, 0 0 Z';
const LEAF_TONES = ['#3c6b22', '#48802a', '#579433', '#69a83d', '#82c04c'];
const LEAF_TONES_DIM = ['#27401a', '#2d4a1d', '#345521', '#3c5f26', '#45692b'];

/**
 * Twigs, canopy mass and leaves for one member.
 *
 * Memoised deliberately: this subtree is a few hundred static paths per member,
 * and the growth clock ticks every frame. Re-rendering it per frame would make
 * the animation crawl, so only props that change its appearance are inputs.
 */
function MemberFoliage({ node, bounds, delayMs, dim, focused }: MemberFoliageProps) {
  const { twigs, leaves, blobs } = useMemo(() => buildBranchFoliage(node), [node]);

  const isAlive = node.member.status === 'alive';
  const palette = dim ? LEAF_TONES_DIM : LEAF_TONES;

  // transform-box: view-box makes transform-origin relative to the viewBox
  // corner, so the sway pivots at the branch's own base.
  const origin = `${node.startX - bounds.minX}px ${node.startY - bounds.minY}px`;

  return (
    <g
      className="foliage-unfurl"
      style={{ animationDelay: `${Math.round(delayMs)}ms` }}
      opacity={dim ? 0.32 : 1}
    >
      {/* Blurred canopy mass behind the leaves, so the crown has depth rather
          than looking like loose leaves floating on black. */}
      {isAlive && (
        <g filter="url(#canopyBlur)" opacity={0.38}>
          {blobs.map((blob, index) => (
            <ellipse
              key={`blob-${index}`}
              cx={blob.x.toFixed(2)}
              cy={blob.y.toFixed(2)}
              rx={blob.rx.toFixed(2)}
              ry={blob.ry.toFixed(2)}
              fill="#0d1708"
            />
          ))}
        </g>
      )}

      {/*
       * Twigs are deliberately NOT animated. They attach part way along their
       * limb, so any sway or scale here would swing them off the wood and open
       * a gap at the joint. They also share the limb's own bark paint and carry
       * no stroke, which is what makes the joins disappear.
       */}
      <g fill={isAlive ? 'url(#bark)' : DEAD_WOOD} stroke="none">
        {twigs.map((twig, index) => (
          <path key={`twig-${index}`} d={ribbonFromRibs(twig.ribs)} />
        ))}
      </g>

      {/* Only the leaves move in the breeze. */}
      <g
        className="animate-leaf-sway"
        style={{
          transformBox: 'view-box',
          transformOrigin: origin,
          animationDelay: `${(node.seed * 5).toFixed(2)}s`,
          animationDuration: `${(7 + node.seed * 4).toFixed(2)}s`,
        }}
      >
        {leaves.map((leaf, index) => (
          <path
            key={`leaf-${index}`}
            d={LEAF_PATH}
            fill={palette[leaf.tone % LEAF_TONE_COUNT]}
            transform={`translate(${leaf.x.toFixed(2)} ${leaf.y.toFixed(2)}) rotate(${leaf.angle.toFixed(
              1
            )}) scale(${leaf.size.toFixed(2)})`}
            style={focused ? { filter: 'brightness(1.4)' } : undefined}
          />
        ))}
      </g>
    </g>
  );
}

export default React.memo(MemberFoliage);
