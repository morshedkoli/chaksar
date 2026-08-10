/**
 * Strand geometry: an irregular, tapering woody segment.
 *
 * A branch is walked segment by segment, turning gradually toward its target
 * heading while drifting randomly. That wander is what separates a tree from a
 * diagram — a perfectly smooth arc always reads as a drawn curve, never as wood.
 */

export interface Rib {
  x: number;
  y: number;
  /** Half-width of the branch at this point. */
  w: number;
}

export interface StrandConfig {
  x: number;
  y: number;
  /** Starting heading in math degrees (90 = straight up). */
  angle: number;
  /** Total turn applied across the strand, in degrees. */
  turn: number;
  length: number;
  widthStart: number;
  widthEnd: number;
  /** Max random heading drift per segment, in degrees. */
  wander: number;
  segments: number;
  /** >1 keeps the branch thick near its base then drops away quickly. */
  taper?: number;
  /** Random thickness variation, 0..1, for a knotted silhouette. */
  widthNoise?: number;
  rng: () => number;
}

export interface Strand {
  ribs: Rib[];
  tipX: number;
  tipY: number;
  /** Heading at the tip, so children can leave tangentially. */
  tipAngle: number;
}

/**
 * Rounds to hundredths.
 *
 * `Math.sin`/`Math.cos` are transcendental: the spec allows implementation-
 * defined precision, so the server and a browser can compute a last-bit-
 * different result from the same inputs. Left alone, that shows up as a
 * hydration mismatch on every coordinate derived from them. Rounding here —
 * at the one place these functions are called to build geometry — collapses
 * both results to the same value, since the platform difference is many
 * orders of magnitude smaller than a hundredth of a pixel.
 */
export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function growStrand(config: StrandConfig): Strand {
  const {
    x,
    y,
    angle,
    turn,
    length,
    widthStart,
    widthEnd,
    wander,
    segments,
    taper = 1.4,
    widthNoise = 0,
    rng,
  } = config;

  const ribs: Rib[] = [{ x, y, w: widthStart / 2 }];
  const step = length / segments;
  const turnPerSegment = turn / segments;

  let heading = angle;
  let cx = x;
  let cy = y;

  for (let i = 1; i <= segments; i++) {
    heading += turnPerSegment + (rng() * 2 - 1) * wander;
    const rad = (heading * Math.PI) / 180;
    cx = round2(cx + Math.cos(rad) * step);
    cy = round2(cy - Math.sin(rad) * step);

    const u = i / segments;
    const base = widthEnd + (widthStart - widthEnd) * Math.pow(1 - u, taper);
    const noise = widthNoise ? 1 + (rng() * 2 - 1) * widthNoise : 1;

    ribs.push({ x: cx, y: cy, w: Math.max(0.35, (base * noise) / 2) });
  }

  return { ribs, tipX: cx, tipY: cy, tipAngle: heading };
}

interface Vec {
  x: number;
  y: number;
}

/** Quadratic spline through a polyline, using segment midpoints as anchors. */
function smoothThrough(points: Vec[]): string {
  if (points.length < 2) return '';
  if (points.length === 2) return ` L ${points[1].x.toFixed(2)} ${points[1].y.toFixed(2)}`;

  let d = '';
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i].x + points[i + 1].x) / 2;
    const my = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x.toFixed(2)} ${points[i].y.toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)}`;
  }
  const last = points[points.length - 1];
  return `${d} L ${last.x.toFixed(2)} ${last.y.toFixed(2)}`;
}

/**
 * Closed outline around a strand, optionally truncated to `grown` of its
 * length so a branch can be drawn part-way through extending.
 */
export function ribbonFromRibs(ribs: Rib[], grown = 1): string {
  if (ribs.length < 2) return '';

  const t = Math.max(0, Math.min(1, grown));
  const last = Math.max(1, Math.round((ribs.length - 1) * t));

  const left: Vec[] = [];
  const right: Vec[] = [];

  for (let i = 0; i <= last; i++) {
    const prev = ribs[Math.max(0, i - 1)];
    const next = ribs[Math.min(ribs.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    left.push({ x: ribs[i].x + nx * ribs[i].w, y: ribs[i].y + ny * ribs[i].w });
    right.push({ x: ribs[i].x - nx * ribs[i].w, y: ribs[i].y - ny * ribs[i].w });
  }

  const reversedRight = [...right].reverse();

  return (
    `M ${left[0].x.toFixed(2)} ${left[0].y.toFixed(2)}` +
    smoothThrough(left) +
    ` L ${reversedRight[0].x.toFixed(2)} ${reversedRight[0].y.toFixed(2)}` +
    smoothThrough(reversedRight) +
    ' Z'
  );
}

/** Point a fraction of the way along a strand. */
export function ribAt(ribs: Rib[], u: number): Rib {
  const clamped = Math.max(0, Math.min(1, u));
  const index = Math.min(ribs.length - 1, Math.round(clamped * (ribs.length - 1)));
  return ribs[index];
}

/** Local heading at a fraction along a strand, in math degrees. */
export function headingAt(ribs: Rib[], u: number): number {
  const clamped = Math.max(0, Math.min(1, u));
  const i = Math.min(ribs.length - 2, Math.floor(clamped * (ribs.length - 1)));
  const dx = ribs[i + 1].x - ribs[i].x;
  const dy = ribs[i + 1].y - ribs[i].y;
  return (Math.atan2(-dy, dx) * 180) / Math.PI;
}

/** Deterministic PRNG so a given member always grows the same branch. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
