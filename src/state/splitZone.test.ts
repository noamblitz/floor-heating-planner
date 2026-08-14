import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  UNDO_GESTURE_WINDOW_MS,
  createUfhStore,
  undoDocument,
  redoDocument,
  type UfhStore,
} from './store';

let store: UfhStore;

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  store = createUfhStore();
});

afterEach(() => {
  vi.useRealTimers();
});

/** Let the gesture window elapse so drawing and splitting are separate undo steps. */
function settleGesture() {
  vi.advanceTimersByTime(UNDO_GESTURE_WINDOW_MS + 1);
}

/** 10 × 5 m at the default 150 mm spacing ≈ 330 m of pipe — far over 100 m. */
function drawBigRoom() {
  store.getState().startDrawRect({ x: 0, y: 0 });
  store.getState().finishDrawRect({ x: 10_000, y: 5_000 });
  return store.getState().zones[0];
}

describe('splitZone', () => {
  it('replaces an over-budget zone with circuits that each fit', () => {
    const original = drawBigRoom();
    expect(original.spiralLengthMm).toBeGreaterThan(100_000);

    const result = store.getState().splitZone(original.id);
    expect(result.ok).toBe(true);

    const zones = store.getState().zones;
    expect(zones.length).toBeGreaterThanOrEqual(3);
    const maxMm = store.getState().maxCircuitLengthM * 1000;
    for (const zone of zones) {
      expect(zone.spiralLengthMm).toBeGreaterThan(0);
      expect(zone.spiralLengthMm).toBeLessThanOrEqual(maxMm);
    }
  });

  it('names the pieces after the original and keeps its settings', () => {
    const original = drawBigRoom();
    store.getState().updateZoneSpacing(original.id, 200);
    store.getState().splitZone(original.id);

    const zones = store.getState().zones;
    expect(zones[0].name).toBe(`${original.name} A`);
    expect(zones[1].name).toBe(`${original.name} B`);
    for (const zone of zones) {
      expect(zone.spacingMm).toBe(200);
      expect(zone.leaderWaypoints).toBeNull();
    }
  });

  it('preserves the total floor area across the split', () => {
    const original = drawBigRoom();
    const before = original.areaMm2;
    store.getState().splitZone(original.id);
    const after = store.getState().zones.reduce((sum, zone) => sum + zone.areaMm2, 0);
    expect(after).toBeGreaterThan(before * 0.99);
    expect(after).toBeLessThan(before * 1.01);
  });

  it('one undo restores the single original zone; redo re-splits', () => {
    const original = drawBigRoom();
    settleGesture();
    store.getState().splitZone(original.id);
    settleGesture();
    const piecesCount = store.getState().zones.length;
    expect(piecesCount).toBeGreaterThan(1);

    undoDocument(store);
    expect(store.getState().zones).toHaveLength(1);
    expect(store.getState().zones[0].id).toBe(original.id);

    redoDocument(store);
    expect(store.getState().zones).toHaveLength(piecesCount);
  });

  it('refuses zones already within budget', () => {
    store.getState().startDrawRect({ x: 0, y: 0 });
    store.getState().finishDrawRect({ x: 4_000, y: 3_000 });
    const zone = store.getState().zones[0];
    const result = store.getState().splitZone(zone.id);
    expect(result.ok).toBe(false);
    expect(store.getState().zones).toHaveLength(1);
  });
});
