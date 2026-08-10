import { FamilyMember } from './types';
import { Rib, Strand, growStrand, ribAt, headingAt, mulberry32, hashSeed, round2 } from './strand';

/**
 * Geometry for a single member rendered as one branch.
 * Angles are math convention: degrees CCW from +x, so 90 points straight up.
 * Coordinates are canvas pixels with y growing downward.
 */
export interface LayoutNode {
  member: FamilyMember;
  depth: number;
  /** Heading this branch aims for, before wander. */
  angle: number;
  /** Actual heading where the branch ends, used to launch its children. */
  tipAngle: number;
  length: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  ribs: Rib[];
  widthStart: number;
  widthEnd: number;
  foliageScale: number;
  /** Stable 0..1 value per member, used for animation offsets. */
  seed: number;
  /** Name-plate centre, nudged off the branch tip when labels would collide. */
  labelX: number;
  labelY: number;
  children: LayoutNode[];
}

export interface LayoutBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface TrunkGeometry {
  baseX: number;
  baseY: number;
  crownX: number;
  crownY: number;
  baseWidth: number;
  crownWidth: number;
  groundY: number;
  ribs: Rib[];
  buttresses: Rib[][];
  surfaceRoots: Rib[][];
}

export interface TreeLayout {
  roots: LayoutNode[];
  nodes: LayoutNode[];
  bounds: LayoutBounds;
  crown: { x: number; y: number };
  trunk: TrunkGeometry;
  maxDepth: number;
}

export const TRUNK_HEIGHT = 230;
export const TRUNK_BASE_WIDTH = 128;
/** Clearance below the trunk base for the root flare to splay into. */
export const GROUND_CLEARANCE = 80;
/** Root limbs start inside the trunk so they emerge from bark, not a cut edge. */
const LIMB_INSET = 34;

const ROOT_FAN_DEGREES = 150;
const BASE_LENGTH = 250;
const LENGTH_DECAY = 0.84;
const MIN_LENGTH = 108;
const WEDGE_SHRINK = 0.9;
/** Low, so generations spread instead of stacking into a vertical column. */
const PARENT_PULL = 0.15;
const LIMB_BASE_WIDTH = 46;
const LIMB_WIDTH_DECAY = 0.68;
const MIN_LIMB_WIDTH = 4;
/** A side branch never exceeds this fraction of its parent's width at the fork. */
const CHILD_WIDTH_RATIO = 0.62;
/**
 * The largest subtree is the parent's continuation, so it keeps almost all of
 * the parent's thickness and leaves highest — apical dominance, which is what
 * gives a tree a readable main line instead of an even starburst.
 */
const LEADER_WIDTH_RATIO = 0.95;
const LEADER_PARENT_PULL = 0.55;
const SOLO_CHILD_JITTER = 20;
/** Where along a parent the first of several siblings forks off. */
const FORK_SPREAD_START = 0.64;
const SOLO_ATTACH_U = 0.9;
/** Root limbs leave the trunk between this height and its tip. */
const TRUNK_FORK_START = 0.58;
const MIN_ANGLE = 14;
const MAX_ANGLE = 166;
/** Padding around the geometry so foliage is not clipped by the fit. */
const BOUNDS_PADDING = 120;

/** Heading drift per segment. Straight branches look manufactured. */
const LIMB_WANDER = 3.2;
const LIMB_SEGMENTS = 14;

function hashToUnit(id: string): number {
  return (hashSeed(id) % 10000) / 10000;
}

function groupByParent(members: FamilyMember[]): Map<string, FamilyMember[]> {
  const byParent = new Map<string, FamilyMember[]>();
  const ids = new Set(members.map((m) => m.id));

  members.forEach((member) => {
    const parentId = member.parentId && ids.has(member.parentId) ? member.parentId : '';
    const siblings = byParent.get(parentId);
    if (siblings) siblings.push(member);
    else byParent.set(parentId, [member]);
  });

  return byParent;
}

/**
 * Leaves in a subtree, which drives how much angular space it is given.
 * Wide families get a wide wedge, so siblings never collide.
 */
function countLeaves(
  member: FamilyMember,
  byParent: Map<string, FamilyMember[]>,
  cache: Map<string, number>,
  seen: Set<string>
): number {
  const cached = cache.get(member.id);
  if (cached !== undefined) return cached;
  if (seen.has(member.id)) return 1; // defensive: cyclic parentId data

  seen.add(member.id);
  const children = byParent.get(member.id) ?? [];
  const total = children.length
    ? children.reduce((sum, child) => sum + countLeaves(child, byParent, cache, seen), 0)
    : 1;
  seen.delete(member.id);

  cache.set(member.id, total);
  return total;
}

const clampAngle = (angle: number) => Math.min(MAX_ANGLE, Math.max(MIN_ANGLE, angle));

const LABEL_HEIGHT = 24;
const LABEL_GAP = 5;

function estimateLabelWidth(member: FamilyMember): number {
  const years = member.status === 'alive' ? 5 : 9;
  return 34 + member.name.length * 6.1 + years * 5.4;
}

interface LabelRect {
  x: number;
  y: number;
  halfW: number;
  halfH: number;
}

function overlaps(a: LabelRect, b: LabelRect): boolean {
  return (
    Math.abs(a.x - b.x) < a.halfW + b.halfW + LABEL_GAP &&
    Math.abs(a.y - b.y) < a.halfH + b.halfH + LABEL_GAP
  );
}

/**
 * Greedy de-collision for name plates. Each label starts on its branch tip and,
 * if that spot is taken, walks outward along the branch and then to the sides,
 * so a plate stays visually attached to the limb it belongs to.
 */
function resolveLabelPositions(nodes: LayoutNode[]): void {
  const placed: LabelRect[] = [];
  const ordered = [...nodes].sort((a, b) => a.depth - b.depth);

  ordered.forEach((node) => {
    const halfW = estimateLabelWidth(node.member) / 2;
    const halfH = LABEL_HEIGHT / 2;

    const rad = (node.tipAngle * Math.PI) / 180;
    const along = { x: Math.cos(rad), y: -Math.sin(rad) };
    const side = { x: -along.y, y: along.x };

    const candidates: Array<{ x: number; y: number }> = [{ x: node.endX, y: node.endY }];
    for (let step = 1; step <= 6; step++) {
      const distance = step * (LABEL_HEIGHT + LABEL_GAP);
      candidates.push(
        { x: node.endX + along.x * distance, y: node.endY + along.y * distance },
        { x: node.endX + side.x * distance, y: node.endY + side.y * distance },
        { x: node.endX - side.x * distance, y: node.endY - side.y * distance },
        { x: node.endX - along.x * distance * 0.6, y: node.endY - along.y * distance * 0.6 }
      );
    }

    const spot =
      candidates.find((c) => !placed.some((p) => overlaps({ ...c, halfW, halfH }, p))) ??
      candidates[0];

    // Re-rounded because `along`/`side` reintroduce sin/cos on top of an
    // already-rounded tip — see `round2` in `strand.ts` for why that matters.
    node.labelX = round2(spot.x);
    node.labelY = round2(spot.y);
    placed.push({ x: node.labelX, y: node.labelY, halfW, halfH });
  });
}

/** Trunk, buttress flares and surface roots, all as irregular strands. */
function buildTrunk(baseX: number, groundY: number, crownWidth: number): TrunkGeometry {
  const rng = mulberry32(20260807);

  const trunk = growStrand({
    x: baseX,
    y: groundY,
    angle: 90,
    turn: -3,
    length: TRUNK_HEIGHT,
    widthStart: TRUNK_BASE_WIDTH,
    widthEnd: crownWidth,
    wander: 1.1,
    segments: 22,
    // Gentle, so the trunk is still substantial where the main limbs leave it.
    taper: 1.7,
    widthNoise: 0.05,
    rng,
  });

  // Buttresses are short, very wide flares that merge the trunk into the ground.
  const buttresses: Rib[][] = [];
  const buttressCount = 5;
  for (let i = 0; i < buttressCount; i++) {
    const spread = (i / (buttressCount - 1) - 0.5) * 2;
    buttresses.push(
      growStrand({
        x: baseX + spread * TRUNK_BASE_WIDTH * 0.2,
        y: groundY - TRUNK_BASE_WIDTH * 0.72,
        // Steep and short: buttresses thicken the trunk into the ground, they
        // are not roots reaching sideways.
        angle: -90 + spread * 30,
        turn: spread * 16,
        length: TRUNK_BASE_WIDTH * (0.55 + Math.abs(spread) * 0.18),
        widthStart: TRUNK_BASE_WIDTH * 0.34,
        widthEnd: TRUNK_BASE_WIDTH * 0.12,
        wander: 1.6,
        segments: 8,
        taper: 1.5,
        rng,
      }).ribs
    );
  }

  // Thin surface roots creeping outward across the ground.
  const surfaceRoots: Rib[][] = [];
  const rootCount = 12;
  for (let i = 0; i < rootCount; i++) {
    const spread = (i / (rootCount - 1) - 0.5) * 2;
    const outward = spread >= 0 ? 1 : -1;
    surfaceRoots.push(
      growStrand({
        x: baseX + spread * TRUNK_BASE_WIDTH * 0.34,
        y: groundY - 10,
        angle: -70 + spread * 78,
        turn: outward * (34 + rng() * 30),
        length: TRUNK_BASE_WIDTH * (0.5 + Math.abs(spread) * 1.05) * (0.75 + rng() * 0.5),
        widthStart: TRUNK_BASE_WIDTH * 0.11 * (0.7 + rng() * 0.6),
        widthEnd: 0.9,
        wander: 4.5,
        segments: 10,
        taper: 1.5,
        rng,
      }).ribs
    );
  }

  return {
    baseX,
    baseY: groundY,
    crownX: trunk.tipX,
    crownY: trunk.tipY,
    baseWidth: TRUNK_BASE_WIDTH,
    crownWidth,
    groundY,
    ribs: trunk.ribs,
    buttresses,
    surfaceRoots,
  };
}

export function calculateTreeLayout(
  members: FamilyMember[],
  canvasWidth: number = 1600,
  canvasHeight: number = 1100
): TreeLayout {
  const groundY = canvasHeight - GROUND_CLEARANCE;
  const baseX = canvasWidth / 2;

  const byParent = groupByParent(members);
  const rootMembers = byParent.get('') ?? [];

  // Size the crown to the limbs it must feed before growing the trunk.
  // The trunk tip is sized to the main limb that continues it, so the join is
  // seamless rather than a flat cap with branches stuck on top.
  const crownWidth = LIMB_BASE_WIDTH * 1.02;

  const trunk = buildTrunk(baseX, groundY, crownWidth);

  // Branches originate below the trunk's tip, buried in the bark.
  const inset = Math.min(LIMB_INSET, trunk.ribs.length - 2);
  const crownRib = trunk.ribs[trunk.ribs.length - 1 - Math.round(inset / 12)];
  const crown = { x: crownRib.x, y: crownRib.y };

  const empty: TreeLayout = {
    roots: [],
    nodes: [],
    bounds: {
      minX: baseX - TRUNK_BASE_WIDTH * 2.2,
      minY: trunk.crownY - 60,
      maxX: baseX + TRUNK_BASE_WIDTH * 2.2,
      maxY: canvasHeight,
    },
    crown,
    trunk,
    maxDepth: 0,
  };

  if (!members || members.length === 0) return empty;

  const leafCache = new Map<string, number>();
  const nodes: LayoutNode[] = [];
  const visiting = new Set<string>();

  function buildNode(
    member: FamilyMember,
    startX: number,
    startY: number,
    incomingAngle: number,
    targetAngle: number,
    wedge: number,
    depth: number,
    /** Ceiling on this branch's base width, derived from its parent. */
    maxWidth: number
  ): LayoutNode {
    visiting.add(member.id);

    const rng = mulberry32(hashSeed(member.id));
    const length = Math.max(MIN_LENGTH, BASE_LENGTH * Math.pow(LENGTH_DECAY, depth));

    // Without this ceiling a limb can be as wide as its parent and simply
    // blanket it, which reads as an abrupt colour seam rather than a fork.
    const nominalWidth = LIMB_BASE_WIDTH * Math.pow(LIMB_WIDTH_DECAY, depth);
    const widthStart = Math.max(MIN_LIMB_WIDTH, Math.min(nominalWidth, maxWidth));
    const widthEnd = Math.max(MIN_LIMB_WIDTH * 0.7, widthStart * LIMB_WIDTH_DECAY);

    // The branch leaves along its parent's heading and turns toward its own,
    // which is what makes a fork read as grown rather than jointed.
    const strand: Strand = growStrand({
      x: startX,
      y: startY,
      angle: incomingAngle,
      turn: targetAngle - incomingAngle,
      length,
      widthStart,
      widthEnd,
      wander: LIMB_WANDER,
      segments: LIMB_SEGMENTS,
      taper: 1.5,
      widthNoise: 0.09,
      rng,
    });

    const node: LayoutNode = {
      member,
      depth,
      angle: targetAngle,
      tipAngle: strand.tipAngle,
      length,
      startX,
      startY,
      endX: strand.tipX,
      endY: strand.tipY,
      ribs: strand.ribs,
      widthStart,
      widthEnd,
      foliageScale: Math.max(0.44, 1 - depth * 0.15),
      seed: hashToUnit(member.id),
      labelX: strand.tipX,
      labelY: strand.tipY,
      children: [],
    };
    nodes.push(node);

    const children = (byParent.get(member.id) ?? []).filter((child) => !visiting.has(child.id));
    if (children.length > 0) {
      const weights = children.map((child) => countLeaves(child, byParent, leafCache, new Set()));
      const totalWeight = weights.reduce((sum, w) => sum + w, 0) || 1;

      const leaderIndex = weights.indexOf(Math.max(...weights));
      // Rank by subtree size: the smallest sibling forks off lowest, the
      // leader highest, so the parent visibly continues into it.
      const heightRank = weights
        .map((weight, index) => ({ weight, index }))
        .sort((a, b) => a.weight - b.weight)
        .reduce<number[]>((acc, entry, position) => {
          acc[entry.index] = position;
          return acc;
        }, []);

      let cursor = targetAngle - wedge / 2;
      children.forEach((child, index) => {
        const slice = (wedge * weights[index]) / totalWeight;
        const sectorMid = cursor + slice / 2;
        cursor += slice;

        const isLeader = index === leaderIndex;
        const pull = isLeader ? LEADER_PARENT_PULL : PARENT_PULL;
        let childAngle = sectorMid + (targetAngle - sectorMid) * pull;
        if (children.length === 1) {
          childAngle += (hashToUnit(child.id) * 2 - 1) * SOLO_CHILD_JITTER;
        }

        // Stagger where siblings leave the parent instead of bursting from a
        // single point — progressive forks are what real branching looks like.
        const attachU =
          children.length === 1
            ? SOLO_ATTACH_U
            : FORK_SPREAD_START +
              (heightRank[index] / (children.length - 1)) * (1 - FORK_SPREAD_START);
        const attach = ribAt(strand.ribs, attachU);

        node.children.push(
          buildNode(
            child,
            attach.x,
            attach.y,
            headingAt(strand.ribs, attachU),
            clampAngle(childAngle),
            slice * WEDGE_SHRINK,
            depth + 1,
            attach.w * 2 * (isLeader ? LEADER_WIDTH_RATIO : CHILD_WIDTH_RATIO)
          )
        );
      });
    }

    visiting.delete(member.id);
    return node;
  }

  const rootWeights = rootMembers.map((m) => countLeaves(m, byParent, leafCache, new Set()));
  const totalRootWeight = rootWeights.reduce((sum, w) => sum + w, 0) || 1;

  const roots: LayoutNode[] = [];
  let rootCursor = 90 - ROOT_FAN_DEGREES / 2;

  const rootLeader = rootWeights.indexOf(Math.max(...rootWeights));
  const rootHeightRank = rootWeights
    .map((weight, index) => ({ weight, index }))
    .sort((a, b) => a.weight - b.weight)
    .reduce<number[]>((acc, entry, position) => {
      acc[entry.index] = position;
      return acc;
    }, []);

  rootMembers.forEach((member, index) => {
    const slice = (ROOT_FAN_DEGREES * rootWeights[index]) / totalRootWeight;
    const sectorMid = rootCursor + slice / 2;
    rootCursor += slice;

    const isLeader = index === rootLeader;
    const pull = isLeader ? LEADER_PARENT_PULL : PARENT_PULL;
    const angle = rootMembers.length === 1 ? 90 : sectorMid + (90 - sectorMid) * pull;

    // Root limbs leave the trunk at staggered heights, all from the one trunk.
    const attachU =
      rootMembers.length === 1
        ? 0.96
        : TRUNK_FORK_START +
          (rootHeightRank[index] / (rootMembers.length - 1)) * (1 - TRUNK_FORK_START);
    const attach = ribAt(trunk.ribs, attachU);

    roots.push(
      buildNode(
        member,
        attach.x,
        attach.y,
        headingAt(trunk.ribs, attachU),
        clampAngle(angle),
        slice * WEDGE_SHRINK,
        0,
        attach.w * 2 * (isLeader ? LEADER_WIDTH_RATIO : CHILD_WIDTH_RATIO)
      )
    );
  });

  if (nodes.length === 0) return empty;

  resolveLabelPositions(nodes);

  const bounds = nodes.reduce<LayoutBounds>(
    (acc, node) => {
      const halfW = estimateLabelWidth(node.member) / 2;
      let next = {
        minX: Math.min(acc.minX, node.labelX - halfW),
        minY: Math.min(acc.minY, node.labelY - LABEL_HEIGHT),
        maxX: Math.max(acc.maxX, node.labelX + halfW),
        maxY: Math.max(acc.maxY, node.labelY + LABEL_HEIGHT),
      };
      node.ribs.forEach((rib) => {
        next = {
          minX: Math.min(next.minX, rib.x - rib.w),
          minY: Math.min(next.minY, rib.y - rib.w),
          maxX: Math.max(next.maxX, rib.x + rib.w),
          maxY: Math.max(next.maxY, rib.y + rib.w),
        };
      });
      return next;
    },
    { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  );

  const flareHalf = TRUNK_BASE_WIDTH * 1.8;

  return {
    roots,
    nodes,
    crown,
    trunk,
    maxDepth: nodes.reduce((max, node) => Math.max(max, node.depth), 0),
    bounds: {
      minX: Math.min(bounds.minX, baseX - flareHalf) - BOUNDS_PADDING,
      minY: bounds.minY - BOUNDS_PADDING,
      maxX: Math.max(bounds.maxX, baseX + flareHalf) + BOUNDS_PADDING,
      maxY: canvasHeight,
    },
  };
}
