import { describe, expect, it } from 'vitest';
import {
  ROTATION_DEAD_ZONE_MM,
  manifoldAngleTowardPointer,
  normalizeAngleDeg,
} from '../manifoldRouting';

const center = { x: 1000, y: 1000 };

describe('manifoldAngleTowardPointer', () => {
  it('maps the cardinal directions (0° = handle straight up, screen-y down)', () => {
    expect(manifoldAngleTowardPointer(center, { x: 1000, y: 0 })).toBe(0);
    expect(manifoldAngleTowardPointer(center, { x: 2000, y: 1000 })).toBe(90);
    expect(manifoldAngleTowardPointer(center, { x: 1000, y: 2000 })).toBe(180);
    expect(manifoldAngleTowardPointer(center, { x: 0, y: 1000 })).toBe(270);
  });

  it('is stable regardless of any current rotation (pure world-frame function)', () => {
    // Same pointer, same answer, every time — the feedback loop the old code
    // had cannot exist when the input is only (center, pointer).
    const pointer = { x: 1400, y: 300 };
    const first = manifoldAngleTowardPointer(center, pointer);
    for (let i = 0; i < 10; i++) {
      expect(manifoldAngleTowardPointer(center, pointer)).toBe(first);
    }
  });

  it('snaps onto 45° multiples when close', () => {
    // 4° off vertical: inside the 6° snap tolerance.
    const nearVertical = { x: 1000 + Math.tan((4 * Math.PI) / 180) * 1000, y: 0 };
    expect(manifoldAngleTowardPointer(center, nearVertical)).toBe(0);
    // 44° — 1° from 45.
    expect(manifoldAngleTowardPointer(center, { x: 1970, y: 5 })).toBe(45);
  });

  it('does not snap far from a 45° multiple', () => {
    const angle = manifoldAngleTowardPointer(center, { x: 1500, y: 100 });
    expect(angle).not.toBeNull();
    expect(angle! % 45).not.toBe(0);
  });

  it('snap across 360 wraps to 0', () => {
    // Slightly left of straight up: raw angle ≈ 357°, must snap to 0, not 360.
    const pointer = { x: 1000 - Math.tan((3 * Math.PI) / 180) * 1000, y: 0 };
    expect(manifoldAngleTowardPointer(center, pointer)).toBe(0);
  });

  it('returns null inside the dead zone (caller keeps the current angle)', () => {
    expect(manifoldAngleTowardPointer(center, center)).toBeNull();
    expect(
      manifoldAngleTowardPointer(center, { x: center.x + ROTATION_DEAD_ZONE_MM - 1, y: center.y }),
    ).toBeNull();
    expect(
      manifoldAngleTowardPointer(center, { x: center.x + ROTATION_DEAD_ZONE_MM + 1, y: center.y }),
    ).toBe(90);
  });
});

describe('normalizeAngleDeg', () => {
  it('wraps into [0, 360)', () => {
    expect(normalizeAngleDeg(0)).toBe(0);
    expect(normalizeAngleDeg(360)).toBe(0);
    expect(normalizeAngleDeg(-90)).toBe(270);
    expect(normalizeAngleDeg(450)).toBe(90);
  });
});
