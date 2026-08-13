import { describe, expect, it } from 'vitest';
import type { Polygon } from '../../types';
import { generateSerpentine } from '../spiral';

const diamond: Polygon = {
  points: [
    { x: 100, y: 0 },
    { x: 200, y: 100 },
    { x: 100, y: 200 },
    { x: 0, y: 100 },
  ],
};

describe('generateSerpentine – non-rectilinear zones are rejected', () => {
  // The generator is rectilinear-only by design: hand-drawn near-square corners
  // are snapped square (see POLYGON_SNAP_TOLERANCE_MM), but genuinely diagonal
  // edges make snapManuallyDrawnRectilinearPolygon return null and the zone
  // gets no spiral at all — an empty path, never a wrong one. A 45° diamond is
  // the canonical rejected shape. (Contour-parallel generation for diagonal
  // walls was dropped with the counterflow rework; if it ever returns, this
  // test should flip back to asserting containment inside the polygon.)
  it('returns an empty path for a 45° diamond instead of a wrong spiral', () => {
    const path = generateSerpentine(diamond, 15, { x: 100, y: 1e9 }, 8);
    expect(path).toHaveLength(0);
  });

  it('still uses the rectangular generator for axis-aligned rectangles', () => {
    const rect: Polygon = {
      points: [
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 3000 },
        { x: 0, y: 3000 },
      ],
    };
    const path = generateSerpentine(rect, 150, { x: 2000, y: 1e9 });
    expect(path.length).toBeGreaterThan(4);

    // Rectangular counter-flow spiral keeps both ends near the manifold edge.
    const start = path[0];
    const end = path[path.length - 1];
    expect(start.y).toBeGreaterThan(2000);
    expect(end.y).toBeGreaterThan(1500);
  });
});

