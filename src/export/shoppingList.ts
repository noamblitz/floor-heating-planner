import { Zone } from '../types';
import { mmToMeters } from '../geometry/length';

/**
 * The shopping list answers one question: what pipe do I order, and how is it
 * cut? One circuit = one uncut run from the roll (spiral + both leader legs),
 * bought with a safety margin and rounded up to whole metres — nobody orders
 * 81.83 m of PEX.
 */

export interface ShoppingCircuit {
  zoneId: string;
  name: string;
  spiralM: number;
  leaderM: number;
  /** Metres to cut for this circuit: (spiral + leader) + safety, rounded up. */
  cutM: number;
  /** False while the zone's leader isn't routed — its cut length is still short. */
  routed: boolean;
}

export interface ShoppingList {
  circuits: ShoppingCircuit[];
  safetyPct: number;
  /** Sum of the per-circuit cut lengths, m. */
  totalCutM: number;
  /** One supply+return port pair on the manifold per circuit. */
  portPairs: number;
  unroutedCount: number;
}

export function buildShoppingList(zones: Zone[], safetyPct: number): ShoppingList {
  const circuits = zones
    .filter((zone) => zone.spiralLengthMm > 0)
    .map((zone) => {
      const spiralM = mmToMeters(zone.spiralLengthMm);
      const leaderM = mmToMeters(zone.leaderLengthMm);
      return {
        zoneId: zone.id,
        name: zone.name,
        spiralM,
        leaderM,
        cutM: Math.ceil((spiralM + leaderM) * (1 + safetyPct / 100)),
        routed: zone.leaderLengthMm > 0,
      };
    });

  return {
    circuits,
    safetyPct,
    totalCutM: circuits.reduce((sum, circuit) => sum + circuit.cutM, 0),
    portPairs: circuits.length,
    unroutedCount: circuits.filter((circuit) => !circuit.routed).length,
  };
}

/** Plain-text rendering for the clipboard — paste straight into an order email. */
export function formatShoppingListText(list: ShoppingList): string {
  const lines = [
    'Underfloor heating pipe order',
    '',
    ...list.circuits.map(
      (circuit) =>
        `${circuit.name}: cut ${circuit.cutM} m` +
        ` (spiral ${circuit.spiralM.toFixed(1)} m + leader ${circuit.leaderM.toFixed(1)} m` +
        ` + ${list.safetyPct}% margin)` +
        (circuit.routed ? '' : ' [leader not routed yet]'),
    ),
    '',
    `Total pipe: ${list.totalCutM} m in ${list.circuits.length} cuts`,
    `Manifold: ${list.portPairs} port pairs`,
  ];
  return lines.join('\n');
}
