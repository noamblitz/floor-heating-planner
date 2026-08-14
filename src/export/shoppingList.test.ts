import { describe, expect, it } from 'vitest';
import { buildShoppingList, formatShoppingListText } from './shoppingList';
import type { Zone } from '../types';

function zone(overrides: Partial<Zone>): Zone {
  return {
    id: 'z1',
    name: 'Living',
    color: '#123456',
    polygon: { points: [] },
    spacingMm: 150,
    paddingMm: 100,
    connectionCorner: 'bottom-left',
    startDirection: 'vertical',
    spiral: null,
    spiralLengthMm: 80_000,
    leaderLengthMm: 6_000,
    areaMm2: 12_000_000,
    leaderWaypoints: [{ x: 0, y: 0 }],
    manifoldPortOffsetMm: 0,
    ...overrides,
  };
}

describe('buildShoppingList', () => {
  it('rounds each cut up to whole metres including the safety margin', () => {
    const list = buildShoppingList([zone({})], 5);
    // (80 + 6) × 1.05 = 90.3 → 91 m
    expect(list.circuits[0].cutM).toBe(91);
    expect(list.totalCutM).toBe(91);
    expect(list.portPairs).toBe(1);
    expect(list.unroutedCount).toBe(0);
  });

  it('zero margin still rounds up to whole metres', () => {
    const list = buildShoppingList([zone({ spiralLengthMm: 80_400, leaderLengthMm: 0 })], 0);
    expect(list.circuits[0].cutM).toBe(81);
  });

  it('flags circuits whose leaders are not routed yet', () => {
    const list = buildShoppingList(
      [zone({}), zone({ id: 'z2', name: 'Bath', leaderLengthMm: 0, leaderWaypoints: null })],
      5,
    );
    expect(list.unroutedCount).toBe(1);
    expect(list.circuits.find((c) => c.zoneId === 'z2')?.routed).toBe(false);
  });

  it('skips zones without a spiral entirely', () => {
    const list = buildShoppingList([zone({ spiralLengthMm: 0 })], 5);
    expect(list.circuits).toHaveLength(0);
    expect(list.totalCutM).toBe(0);
  });

  it('sums totals across circuits', () => {
    const list = buildShoppingList(
      [zone({}), zone({ id: 'z2', name: 'Kitchen', spiralLengthMm: 40_000, leaderLengthMm: 4_000 })],
      5,
    );
    // 91 + ceil(44 × 1.05 = 46.2 → 47)
    expect(list.totalCutM).toBe(91 + 47);
    expect(list.portPairs).toBe(2);
  });
});

describe('formatShoppingListText', () => {
  it('renders an order-ready plain text list', () => {
    const text = formatShoppingListText(
      buildShoppingList(
        [zone({}), zone({ id: 'z2', name: 'Bath', leaderLengthMm: 0, leaderWaypoints: null })],
        5,
      ),
    );
    expect(text).toContain('Living: cut 91 m');
    expect(text).toContain('[leader not routed yet]');
    expect(text).toContain('Total pipe:');
    expect(text).toContain('2 port pairs');
  });
});
