import { beforeEach, describe, expect, it } from 'vitest';
import { createUfhStore, type UfhStore } from './store';

let store: UfhStore;

beforeEach(() => {
  localStorage.clear();
  store = createUfhStore();
});

/** Simulate the polygon tool: a sequence of raw clicks, then close. */
function drawPolygon(clicks: { x: number; y: number }[]) {
  for (const click of clicks) store.getState().addDrawingPoint(click);
  store.getState().closeZone();
}

function edgesAreRectilinear(points: { x: number; y: number }[]): boolean {
  return points.every((a, i) => {
    const b = points[(i + 1) % points.length];
    return a.x === b.x || a.y === b.y;
  });
}

describe('polygon zone drawing (the "polygon never draws pipes" bug)', () => {
  it('sloppy hand clicks still produce a rectilinear outline and a spiral', () => {
    // A "rectangle" as a human actually clicks it at house zoom: every corner
    // tens of millimetres off — far beyond the generator's 50 mm forgiveness.
    drawPolygon([
      { x: 30, y: -60 },
      { x: 4080, y: 70 },
      { x: 3950, y: 3090 },
      { x: -80, y: 2930 },
    ]);

    const zone = store.getState().zones[0];
    expect(zone).toBeDefined();
    expect(edgesAreRectilinear(zone.polygon.points)).toBe(true);
    expect(zone.spiralLengthMm).toBeGreaterThan(10_000);
  });

  it('inserts the closing corner when the drawn ring does not line up', () => {
    // Only three committed corners: closing needs the fourth inserted.
    drawPolygon([
      { x: 0, y: 0 },
      { x: 4000, y: 50 },
      { x: 3960, y: 3000 },
    ]);

    const zone = store.getState().zones[0];
    expect(zone).toBeDefined();
    expect(zone.polygon.points).toHaveLength(4);
    expect(edgesAreRectilinear(zone.polygon.points)).toBe(true);
    expect(zone.spiralLengthMm).toBeGreaterThan(10_000);
  });

  it('sloppy L-shape gets a spiral', () => {
    drawPolygon([
      { x: 20, y: -40 },
      { x: 6050, y: 30 },
      { x: 5980, y: 3060 },
      { x: 3040, y: 2950 },
      { x: 2990, y: 6070 },
      { x: -60, y: 5940 },
    ]);

    const zone = store.getState().zones[0];
    expect(zone).toBeDefined();
    expect(edgesAreRectilinear(zone.polygon.points)).toBe(true);
    expect(zone.spiralLengthMm).toBeGreaterThan(10_000);
  });

  it('swallows the stray near-duplicate points a double-click leaves behind', () => {
    store.getState().addDrawingPoint({ x: 0, y: 0 });
    store.getState().addDrawingPoint({ x: 4000, y: 0 });
    store.getState().addDrawingPoint({ x: 4000, y: 3000 });
    store.getState().addDrawingPoint({ x: 0, y: 3000 });
    // Double-click habit: two more clicks land within a few screen pixels of
    // the last corner (tens of mm at drawing zoom). Same click, not new corners.
    store.getState().addDrawingPoint({ x: 32, y: 3028 });
    store.getState().addDrawingPoint({ x: -18, y: 2985 });
    store.getState().closeZone();

    const zone = store.getState().zones[0];
    expect(zone).toBeDefined();
    expect(zone.polygon.points).toHaveLength(4);
    expect(zone.spiralLengthMm).toBeGreaterThan(10_000);
  });

  it('still refuses fewer than 3 points', () => {
    drawPolygon([
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
    ]);
    expect(store.getState().zones).toHaveLength(0);
  });
});
