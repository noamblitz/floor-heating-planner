import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  UNDO_GESTURE_WINDOW_MS,
  createUfhStore,
  flushHistoryGesture,
  redoDocument,
  undoDocument,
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

/** Let the gesture window elapse so pending edits commit to history. */
function settleGesture() {
  vi.advanceTimersByTime(UNDO_GESTURE_WINDOW_MS + 1);
}

function drawRectZone(x1: number, y1: number, x2: number, y2: number) {
  store.getState().startDrawRect({ x: x1, y: y1 });
  store.getState().finishDrawRect({ x: x2, y: y2 });
}

describe('undo/redo', () => {
  it('starts with empty history (hydration is not an undo entry)', () => {
    expect(store.temporal.getState().pastStates).toHaveLength(0);
    expect(store.temporal.getState().futureStates).toHaveLength(0);
  });

  it('undoes and redoes zone creation', () => {
    drawRectZone(0, 0, 4000, 3000);
    settleGesture();
    expect(store.getState().zones).toHaveLength(1);

    undoDocument(store);
    expect(store.getState().zones).toHaveLength(0);

    redoDocument(store);
    expect(store.getState().zones).toHaveLength(1);
    expect(store.getState().zones[0].spiral?.length ?? 0).toBeGreaterThan(0);
  });

  it('undoes manifold placement', () => {
    store.getState().setManifold({ x: 1000, y: 5000 });
    settleGesture();
    expect(store.getState().manifold).not.toBeNull();

    undoDocument(store);
    expect(store.getState().manifold).toBeNull();
  });

  it('groups a burst of writes into a single undo step', () => {
    drawRectZone(0, 0, 4000, 3000);
    settleGesture();
    const zoneId = store.getState().zones[0].id;
    const originalPolygon = store.getState().zones[0].polygon;

    // A vertex drag: many rapid writes within the gesture window.
    for (let i = 1; i <= 10; i++) {
      store.getState().updateZoneVertex(zoneId, 2, { x: 4000 + i * 50, y: 3000 + i * 50 });
      vi.advanceTimersByTime(16);
    }
    settleGesture();

    undoDocument(store);
    expect(store.getState().zones[0].polygon).toEqual(originalPolygon);
  });

  it('undoing before the gesture window elapses still works (flush on undo)', () => {
    drawRectZone(0, 0, 4000, 3000);
    // No settleGesture(): undo must commit the pending gesture itself.
    undoDocument(store);
    expect(store.getState().zones).toHaveLength(0);
  });

  it('does not record view or tool state', () => {
    store.getState().setToolMode('drawRect');
    store.getState().setStageTransform(0.2, 100, 100);
    settleGesture();
    expect(store.temporal.getState().pastStates).toHaveLength(0);
  });

  it('records settings changes', () => {
    const before = store.getState().defaultSpacingMm;
    store.getState().setDefaultSpacing(100);
    settleGesture();
    undoDocument(store);
    expect(store.getState().defaultSpacingMm).toBe(before);
  });

  it('caps history at the limit without breaking undo', () => {
    for (let i = 0; i < 120; i++) {
      store.getState().setDefaultSpacing(50 + i);
      settleGesture();
    }
    expect(store.temporal.getState().pastStates.length).toBeLessThanOrEqual(100);
    undoDocument(store);
    expect(store.getState().defaultSpacingMm).toBe(50 + 118);
  });

  it('flushHistoryGesture commits pending edits immediately', () => {
    drawRectZone(0, 0, 2000, 2000);
    flushHistoryGesture(store);
    expect(store.temporal.getState().pastStates.length).toBeGreaterThan(0);
  });
});
