import { describe, expect, it } from 'vitest';
import { closingCorner, closingPath, pointsCoincide, snapOrthogonal } from '../polygonDrawing';

describe('snapOrthogonal', () => {
  it('snaps a horizontal-leaning click onto the previous y', () => {
    expect(snapOrthogonal({ x: 0, y: 0 }, { x: 4000, y: 80 })).toEqual({ x: 4000, y: 0 });
  });

  it('snaps a vertical-leaning click onto the previous x', () => {
    expect(snapOrthogonal({ x: 0, y: 0 }, { x: 80, y: 3000 })).toEqual({ x: 0, y: 3000 });
  });

  it('treats an exact diagonal as horizontal (dominant-axis tie)', () => {
    expect(snapOrthogonal({ x: 0, y: 0 }, { x: 500, y: 500 })).toEqual({ x: 500, y: 0 });
  });
});

describe('closingCorner', () => {
  it('returns null when the closing edge is already straight', () => {
    // Last point shares x with the first: closes vertically as-is.
    expect(
      closingCorner([
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 3000 },
        { x: 0, y: 3000 },
      ]),
    ).toBeNull();
  });

  it('inserts the corner perpendicular to the final drawn edge', () => {
    // Final edge (4000,0)→(4000,3000) is vertical, so the close turns
    // horizontal first: corner at (0, 3000), i.e. { x: first.x, y: last.y }.
    expect(
      closingCorner([
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 3000 },
      ]),
    ).toEqual({ x: 0, y: 3000 });
  });

  it('mirrors the corner when the final edge is horizontal', () => {
    // Final edge (4000,3000)→(1000,3000) is horizontal → close turns vertical
    // first: corner at (1000, 0) = { x: last.x, y: first.y }.
    expect(
      closingCorner([
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 3000 },
        { x: 1000, y: 3000 },
      ]),
    ).toEqual({ x: 1000, y: 0 });
  });
});

describe('closingPath', () => {
  it('is [last, first] when no corner is needed', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 4000, y: 3000 },
      { x: 0, y: 3000 },
    ];
    expect(closingPath(points)).toEqual([points[3], points[0]]);
  });

  it('is [last, corner, first] when a corner is inserted', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 4000, y: 3000 },
    ];
    expect(closingPath(points)).toEqual([points[2], { x: 0, y: 3000 }, points[0]]);
  });
});

describe('pointsCoincide', () => {
  it('absorbs sub-millimetre jitter by default and nothing more', () => {
    expect(pointsCoincide({ x: 100, y: 100 }, { x: 100.5, y: 99.5 })).toBe(true);
    expect(pointsCoincide({ x: 100, y: 100 }, { x: 103, y: 100 })).toBe(false);
  });

  it('widens with an explicit tolerance (screen-space dedupe)', () => {
    expect(pointsCoincide({ x: 100, y: 100 }, { x: 140, y: 70 }, 50)).toBe(true);
    expect(pointsCoincide({ x: 100, y: 100 }, { x: 160, y: 100 }, 50)).toBe(false);
  });
});
