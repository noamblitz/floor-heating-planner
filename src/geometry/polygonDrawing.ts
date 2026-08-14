import { Point } from '../types';

/**
 * Draw-time helpers for the free-polygon zone tool.
 *
 * The spiral generator only accepts rectilinear outlines, and its post-hoc
 * 50 mm snap forgives about two screen pixels of click error — nothing a hand
 * actually achieves. So instead of repairing sloppy polygons after the fact,
 * the tool makes them impossible: every committed click is snapped orthogonal
 * to the vertex before it, and the closing edge gets its corner inserted
 * automatically. What you see while drawing is exactly what the generator
 * receives.
 */

const COINCIDENT_MM = 1;

/**
 * Repeat clicks landing within this many screen pixels of the last vertex are
 * the same click, not a new corner — divide by pxPerMm for the mm tolerance.
 */
export const CLICK_DEDUPE_PX = 5;

/**
 * Dominant-axis orthogonal snap: the edge from `prev` to the returned point is
 * exactly horizontal or vertical — whichever way the click leaned.
 */
export function snapOrthogonal(prev: Point, raw: Point): Point {
  const dx = raw.x - prev.x;
  const dy = raw.y - prev.y;
  return Math.abs(dx) >= Math.abs(dy) ? { x: raw.x, y: prev.y } : { x: prev.x, y: raw.y };
}

export function pointsCoincide(a: Point, b: Point, toleranceMm = COINCIDENT_MM): boolean {
  return Math.abs(a.x - b.x) <= toleranceMm && Math.abs(a.y - b.y) <= toleranceMm;
}

/**
 * The corner that closes `last` back around to `first` orthogonally, or null
 * when the closing edge already runs straight. The corner turns perpendicular
 * to the final drawn edge, so the close never doubles back along it.
 */
export function closingCorner(points: Point[]): Point | null {
  if (points.length < 3) return null;
  const first = points[0];
  const prev = points[points.length - 2];
  const last = points[points.length - 1];

  if (Math.abs(last.x - first.x) <= COINCIDENT_MM || Math.abs(last.y - first.y) <= COINCIDENT_MM) {
    return null;
  }

  const lastEdgeIsHorizontal = Math.abs(last.x - prev.x) >= Math.abs(last.y - prev.y);
  return lastEdgeIsHorizontal ? { x: last.x, y: first.y } : { x: first.x, y: last.y };
}

/**
 * The full closing path from the last committed vertex back to the first —
 * for previewing what closing will add: [last, corner?, first].
 */
export function closingPath(points: Point[]): Point[] {
  if (points.length < 3) return [];
  const corner = closingCorner(points);
  const last = points[points.length - 1];
  return corner ? [last, corner, points[0]] : [last, points[0]];
}
