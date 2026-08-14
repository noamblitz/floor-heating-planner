import ClipperLib from 'clipper-lib';
import { Point } from '../types';
import { polygonArea } from './offset';

/**
 * Splitting an over-budget zone into circuit-sized pieces.
 *
 * A room that needs more pipe than one circuit may carry gets straight,
 * axis-aligned cuts across its long axis, placed at equal-area fractions so
 * the resulting circuits come out balanced rather than one long and one
 * stubby. Placement is by area, but acceptance is by the real generator: the
 * caller supplies a `measure` function that produces the actual spiral length
 * for a candidate piece, and the piece count is raised until every piece
 * passes. Cutting is done with Clipper booleans, so concave rooms whose slab
 * falls apart into several islands just yield more (valid) pieces.
 */

/** Give up beyond this many circuits — a room needing more is drawn wrong. */
export const MAX_SPLIT_PIECES = 8;

/** Actual spiral length in mm for a candidate piece; 0 = piece too small/degenerate. */
export type MeasureSpiralMm = (points: Point[]) => number;

export type SplitResult =
  | { ok: true; pieces: Point[][] }
  | { ok: false; reason: string };

function toClipperPath(points: Point[]): ClipperLib.Path {
  return points.map((p) => ({ X: Math.round(p.x), Y: Math.round(p.y) }));
}

function fromClipperPath(path: ClipperLib.Path): Point[] {
  return path.map((p) => ({ x: p.X, y: p.Y }));
}

/** Intersect a polygon with an axis-aligned slab; may return several islands. */
export function clipToSlab(
  points: Point[],
  axis: 'x' | 'y',
  min: number,
  max: number,
): Point[][] {
  const bounds = 1e9;
  const slab: Point[] =
    axis === 'x'
      ? [
          { x: min, y: -bounds },
          { x: max, y: -bounds },
          { x: max, y: bounds },
          { x: min, y: bounds },
        ]
      : [
          { x: -bounds, y: min },
          { x: -bounds, y: max },
          { x: bounds, y: max },
          { x: bounds, y: min },
        ];

  const clipper = new ClipperLib.Clipper();
  clipper.AddPaths([toClipperPath(points)], ClipperLib.PolyType.ptSubject, true);
  clipper.AddPaths([toClipperPath(slab)], ClipperLib.PolyType.ptClip, true);
  const solution: ClipperLib.Paths = [];
  clipper.Execute(
    ClipperLib.ClipType.ctIntersection,
    solution,
    ClipperLib.PolyFillType.pftNonZero,
    ClipperLib.PolyFillType.pftNonZero,
  );
  // Discard slivers thinner than a pipe could ever use.
  return solution
    .map(fromClipperPath)
    .filter((piece) => Math.abs(polygonArea(piece)) > 10_000); // > 100 cm²
}

function boundingRange(points: Point[], axis: 'x' | 'y'): [number, number] {
  const values = points.map((p) => (axis === 'x' ? p.x : p.y));
  return [Math.min(...values), Math.max(...values)];
}

/**
 * The cut coordinate that puts `fraction` of the polygon's area on the low
 * side, found by bisection — exact enough for cuts, no scanline bookkeeping,
 * and shape-agnostic (works for any rectilinear outline Clipper accepts).
 */
function areaQuantileCut(
  points: Point[],
  axis: 'x' | 'y',
  fraction: number,
  totalArea: number,
): number {
  let [lo, hi] = boundingRange(points, axis);
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const lowArea = clipToSlab(points, axis, -1e9, mid).reduce(
      (sum, piece) => sum + Math.abs(polygonArea(piece)),
      0,
    );
    if (lowArea < fraction * totalArea) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}

/** Cut into `n` equal-area bands across the long axis; islands count as their own pieces. */
export function cutIntoBands(points: Point[], n: number): Point[][] {
  const [minX, maxX] = boundingRange(points, 'x');
  const [minY, maxY] = boundingRange(points, 'y');
  const axis: 'x' | 'y' = maxX - minX >= maxY - minY ? 'x' : 'y';
  const [lo, hi] = axis === 'x' ? [minX, maxX] : [minY, maxY];
  const totalArea = Math.abs(polygonArea(points));

  const cuts = [lo];
  for (let k = 1; k < n; k++) {
    cuts.push(areaQuantileCut(points, axis, k / n, totalArea));
  }
  cuts.push(hi);

  const pieces: Point[][] = [];
  for (let k = 0; k < n; k++) {
    // A hair of overlap on the cut line itself is fine; clipper resolves it.
    pieces.push(...clipToSlab(points, axis, cuts[k], cuts[k + 1]));
  }
  return pieces;
}

/**
 * Split a polygon into the fewest balanced pieces whose real generated spirals
 * all fit the budget.
 */
export function splitPolygonForBudget(
  points: Point[],
  measure: MeasureSpiralMm,
  maxSpiralMm: number,
): SplitResult {
  const whole = measure(points);
  if (whole <= 0) {
    return { ok: false, reason: 'This zone has no spiral to split.' };
  }
  if (whole <= maxSpiralMm) {
    return { ok: false, reason: 'This zone is already within the circuit budget.' };
  }

  const startN = Math.max(2, Math.ceil(whole / maxSpiralMm));
  for (let n = startN; n <= MAX_SPLIT_PIECES; n++) {
    const pieces = cutIntoBands(points, n);
    const lengths = pieces.map(measure);
    if (lengths.every((len) => len > 0 && len <= maxSpiralMm)) {
      return { ok: true, pieces };
    }
  }
  return {
    ok: false,
    reason: `Could not fit the zone into ${MAX_SPLIT_PIECES} circuits — split it manually into smaller zones.`,
  };
}
