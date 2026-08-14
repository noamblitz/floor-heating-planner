import { describe, expect, it } from 'vitest';
import { pathLengthMm } from '../length';
import { polygonArea } from '../offset';
import { generateSerpentine } from '../spiral';
import { MAX_SPLIT_PIECES, cutIntoBands, splitPolygonForBudget } from '../zoneSplitting';
import type { Point } from '../../types';

const SPACING = 150;
const PADDING = 100;
const HINT = { x: 3000, y: 1e9 };

/** Measure with the real generator — exactly what the store does. */
const measure = (points: Point[]): number =>
  pathLengthMm(generateSerpentine({ points }, SPACING, HINT, PADDING));

const rect = (w: number, h: number): Point[] => [
  { x: 0, y: 0 },
  { x: w, y: 0 },
  { x: w, y: h },
  { x: 0, y: h },
];

// 10 × 5 m living room: ~50 m² ≈ 330 m of pipe at 150 mm — several circuits.
const BIG_RECT = rect(10_000, 5_000);

const BIG_L: Point[] = [
  { x: 0, y: 0 },
  { x: 12_000, y: 0 },
  { x: 12_000, y: 4_000 },
  { x: 6_000, y: 4_000 },
  { x: 6_000, y: 8_000 },
  { x: 0, y: 8_000 },
];

// U-shape: cutting across the opening can produce disconnected islands.
const BIG_U: Point[] = [
  { x: 0, y: 0 },
  { x: 3_000, y: 0 },
  { x: 3_000, y: 6_000 },
  { x: 6_000, y: 6_000 },
  { x: 6_000, y: 0 },
  { x: 9_000, y: 0 },
  { x: 9_000, y: 9_000 },
  { x: 0, y: 9_000 },
];

const MAX_MM = 100_000;

function totalArea(pieces: Point[][]): number {
  return pieces.reduce((sum, piece) => sum + Math.abs(polygonArea(piece)), 0);
}

describe('cutIntoBands', () => {
  it('cuts a rectangle into n balanced, area-preserving pieces', () => {
    const pieces = cutIntoBands(BIG_RECT, 4);
    expect(pieces).toHaveLength(4);

    const areas = pieces.map((piece) => Math.abs(polygonArea(piece)));
    const target = Math.abs(polygonArea(BIG_RECT)) / 4;
    for (const area of areas) {
      expect(area).toBeGreaterThan(target * 0.9);
      expect(area).toBeLessThan(target * 1.1);
    }
    expect(totalArea(pieces)).toBeCloseTo(Math.abs(polygonArea(BIG_RECT)), -6);
  });

  it('keeps pieces rectilinear (axis cuts of a rectilinear outline)', () => {
    for (const piece of cutIntoBands(BIG_L, 3)) {
      for (let i = 0; i < piece.length; i++) {
        const a = piece[i];
        const b = piece[(i + 1) % piece.length];
        expect(a.x === b.x || a.y === b.y).toBe(true);
      }
    }
  });

  it('handles bands that fall apart into islands (U-shape)', () => {
    const pieces = cutIntoBands(BIG_U, 3);
    // At least the requested bands; islands may add more.
    expect(pieces.length).toBeGreaterThanOrEqual(3);
    expect(totalArea(pieces)).toBeCloseTo(Math.abs(polygonArea(BIG_U)), -6);
  });
});

describe('splitPolygonForBudget', () => {
  it('splits a big rectangle so every real spiral fits the budget, balanced', () => {
    const result = splitPolygonForBudget(BIG_RECT, measure, MAX_MM);
    if (!result.ok) throw new Error(result.reason);

    const lengths = result.pieces.map(measure);
    for (const len of lengths) {
      expect(len).toBeGreaterThan(0);
      expect(len).toBeLessThanOrEqual(MAX_MM);
    }
    // Balanced: no piece more than ~1.6× another (straight cuts, real spirals).
    expect(Math.max(...lengths) / Math.min(...lengths)).toBeLessThan(1.6);
    // Optimal-ish: not more pieces than the estimate demands plus slack.
    expect(result.pieces.length).toBeLessThanOrEqual(Math.ceil(measure(BIG_RECT) / MAX_MM) + 1);
  });

  it('splits an L-shaped room', () => {
    const result = splitPolygonForBudget(BIG_L, measure, MAX_MM);
    if (!result.ok) throw new Error(result.reason);
    for (const piece of result.pieces) {
      const len = measure(piece);
      expect(len).toBeGreaterThan(0);
      expect(len).toBeLessThanOrEqual(MAX_MM);
    }
  });

  it('splits a U-shaped room', () => {
    const result = splitPolygonForBudget(BIG_U, measure, MAX_MM);
    if (!result.ok) throw new Error(result.reason);
    for (const piece of result.pieces) {
      const len = measure(piece);
      expect(len).toBeGreaterThan(0);
      expect(len).toBeLessThanOrEqual(MAX_MM);
    }
  });

  it('refuses a zone already within budget', () => {
    const result = splitPolygonForBudget(rect(4_000, 3_000), measure, MAX_MM);
    expect(result.ok).toBe(false);
  });

  it('refuses a degenerate zone with no spiral', () => {
    const result = splitPolygonForBudget(rect(100, 100), measure, MAX_MM);
    expect(result.ok).toBe(false);
  });

  it('gives up beyond MAX_SPLIT_PIECES instead of shredding the room', () => {
    // A monster area that would need far more than the cap at 150 mm spacing.
    const result = splitPolygonForBudget(rect(40_000, 30_000), measure, MAX_MM);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain(String(MAX_SPLIT_PIECES));
  });
});
