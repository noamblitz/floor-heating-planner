import { beforeEach, describe, expect, it } from 'vitest';
import {
  HEAT_PUMP_PRESET,
  createUfhStore,
  mergePersistedStoreState,
  partializeStoreState,
  type UfhStore,
} from './store';

let store: UfhStore;

beforeEach(() => {
  localStorage.clear();
  store = createUfhStore();
});

function drawRectZone(x1: number, y1: number, x2: number, y2: number) {
  store.getState().startDrawRect({ x: x1, y: y1 });
  store.getState().finishDrawRect({ x: x2, y: y2 });
}

describe('project default settings', () => {
  it('new zones inherit the default padding', () => {
    store.getState().setDefaultPadding(250);
    drawRectZone(0, 0, 4000, 3000);
    expect(store.getState().zones[0].paddingMm).toBe(250);
  });

  it('changing the default leaves existing zones untouched', () => {
    drawRectZone(0, 0, 4000, 3000);
    const before = store.getState().zones[0].paddingMm;
    store.getState().setDefaultPadding(300);
    expect(store.getState().zones[0].paddingMm).toBe(before);
  });

  it('clamps negative padding to zero', () => {
    store.getState().setDefaultPadding(-50);
    expect(store.getState().defaultPaddingMm).toBe(0);
  });

  it('default padding survives a save/load round trip', () => {
    store.getState().setDefaultPadding(200);
    const saved = partializeStoreState(store.getState());
    const other = createUfhStore();
    const merged = mergePersistedStoreState(saved, other.getState());
    expect(merged.defaultPaddingMm).toBe(200);
  });

  it('older saves without defaultPaddingMm keep the built-in default', () => {
    const saved = partializeStoreState(store.getState());
    const legacy = { ...saved } as Record<string, unknown>;
    delete legacy.defaultPaddingMm;
    const merged = mergePersistedStoreState(legacy, createUfhStore().getState());
    expect(merged.defaultPaddingMm).toBe(store.getState().defaultPaddingMm);
  });
});

describe('heat-pump preset', () => {
  it('applies all preset values', () => {
    store.getState().applyHeatPumpPreset();
    const state = store.getState();
    expect(state.defaultSpacingMm).toBe(HEAT_PUMP_PRESET.defaultSpacingMm);
    expect(state.defaultPaddingMm).toBe(HEAT_PUMP_PRESET.defaultPaddingMm);
    expect(state.maxCircuitLengthM).toBe(HEAT_PUMP_PRESET.maxCircuitLengthM);
    expect(state.supplyTempC).toBe(HEAT_PUMP_PRESET.supplyTempC);
    expect(state.returnTempC).toBe(HEAT_PUMP_PRESET.returnTempC);
  });

  it('does not restyle zones that were already drawn', () => {
    drawRectZone(0, 0, 4000, 3000);
    const { spacingMm, paddingMm } = store.getState().zones[0];
    store.getState().applyHeatPumpPreset();
    expect(store.getState().zones[0].spacingMm).toBe(spacingMm);
    expect(store.getState().zones[0].paddingMm).toBe(paddingMm);
    // ...but the NEXT zone drawn uses the preset defaults.
    drawRectZone(5000, 0, 9000, 3000);
    expect(store.getState().zones[1].spacingMm).toBe(HEAT_PUMP_PRESET.defaultSpacingMm);
    expect(store.getState().zones[1].paddingMm).toBe(HEAT_PUMP_PRESET.defaultPaddingMm);
  });
});
