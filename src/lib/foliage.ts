import { LayoutNode } from './treeLayout';
import { Rib, growStrand, ribAt, headingAt, mulberry32, hashSeed } from './strand';

export interface Twig {
  ribs: Rib[];
  level: number;
}

export interface LeafSpec {
  x: number;
  y: number;
  angle: number;
  size: number;
  tone: number;
}

/** Soft dark mass drawn behind the leaves to give the canopy depth. */
export interface CanopyBlob {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

export interface BranchFoliage {
  twigs: Twig[];
  leaves: LeafSpec[];
  blobs: CanopyBlob[];
}

export const LEAF_TONE_COUNT = 5;

/**
 * Colour of weathered dead wood. Dead limbs fade into this along their length
 * and dead twigs use it flat, so twig-to-limb joins are the same colour and
 * therefore invisible.
 */
export const DEAD_WOOD = '#544d43';

/** Twigs per level. Three levels of subdivision is what reads as a real tree. */
const SPROUTS_PER_LEVEL = [4, 3, 2];
const MAX_LEVEL = SPROUTS_PER_LEVEL.length;
/** Fraction of parent length a sprout inherits at each level. */
const LENGTH_RATIO = [0.42, 0.5, 0.55];
const LEAVES_PER_TERMINAL = 6;

/**
 * Recursive twig subdivision off a member's limb.
 *
 * A family tree has only as many limbs as it has members, which is nowhere near
 * enough structure to read as a tree. These twigs carry no data — they exist so
 * the silhouette has the branching density a real canopy has.
 */
export function buildBranchFoliage(node: LayoutNode): BranchFoliage {
  const rng = mulberry32(hashSeed(node.member.id) ^ 0x5f3a);
  const isAlive = node.member.status === 'alive';

  const twigs: Twig[] = [];
  const leaves: LeafSpec[] = [];
  const blobs: CanopyBlob[] = [];

  const leafSize = 15 * node.foliageScale;

  function sprout(parentRibs: Rib[], parentLength: number, level: number): void {
    if (level >= MAX_LEVEL) return;

    const count = SPROUTS_PER_LEVEL[level];
    const isTerminalLevel = level === MAX_LEVEL - 1;

    for (let i = 0; i < count; i++) {
      // Spread attachment points along the outer part of the parent.
      const u = 0.32 + (0.68 * (i + 0.5)) / count + (rng() - 0.5) * 0.1;
      const base = ribAt(parentRibs, u);
      const heading = headingAt(parentRibs, u);

      const side = i % 2 === 0 ? 1 : -1;
      const divergence = side * (26 + rng() * 34);
      const length = parentLength * LENGTH_RATIO[level] * (0.75 + rng() * 0.5);
      const widthStart = Math.max(0.9, base.w * 2 * 0.5);

      const strand = growStrand({
        x: base.x,
        y: base.y,
        angle: heading,
        turn: divergence + side * (rng() * 22),
        length,
        widthStart,
        widthEnd: Math.max(0.5, widthStart * 0.3),
        wander: 5,
        segments: 8,
        taper: 1.4,
        rng,
      });

      twigs.push({ ribs: strand.ribs, level });

      // One soft mass per mid-level twig, rather than per terminal: enough to
      // read as canopy depth without stacking dozens of blurred ellipses.
      if (isAlive && level === MAX_LEVEL - 2) {
        blobs.push({
          x: strand.tipX,
          y: strand.tipY,
          rx: leafSize * 3.4,
          ry: leafSize * 2.8,
        });
      }

      if (isTerminalLevel) {
        if (isAlive) addLeaves(strand.ribs, rng);
      } else {
        sprout(strand.ribs, length, level + 1);
      }
    }
  }

  function addLeaves(twigRibs: Rib[], random: () => number): void {
    for (let i = 0; i < LEAVES_PER_TERMINAL; i++) {
      // Leaves ride the outer two thirds of the twig, plus a tuft past the tip.
      const u = 0.3 + random() * 0.85;
      const anchor = ribAt(twigRibs, Math.min(1, u));
      const heading = headingAt(twigRibs, Math.min(1, u));
      const rad = (heading * Math.PI) / 180;
      const sideX = Math.sin(rad);
      const sideY = Math.cos(rad);
      const offset = (random() * 2 - 1) * leafSize * 1.1;
      const overshoot = u > 1 ? (u - 1) * 40 : 0;

      leaves.push({
        x: anchor.x + sideX * offset + Math.cos(rad) * overshoot,
        y: anchor.y + sideY * offset - Math.sin(rad) * overshoot,
        angle: -heading + (random() * 2 - 1) * 75,
        size: leafSize * (0.75 + random() * 0.6),
        // Bias upper leaves lighter, as if lit from above.
        tone: Math.min(
          LEAF_TONE_COUNT - 1,
          Math.floor(random() * LEAF_TONE_COUNT * 0.7 + (offset < 0 ? 1.4 : 0))
        ),
      });
    }
  }

  sprout(node.ribs, node.length, 0);

  return { twigs, leaves, blobs };
}
