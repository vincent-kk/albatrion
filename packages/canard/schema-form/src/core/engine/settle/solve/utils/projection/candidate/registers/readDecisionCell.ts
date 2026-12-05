import type { DecisionRange, GateCell } from '../../../../types/checkpointRegister';

/**
 * Read one decision from an occurrence's register range.
 * @param range - Installed cells at the concrete host
 * @param key - Bound condition occurrence
 * @returns The cell assigned to that key, if present
 */
export function readDecisionCell(
  range: DecisionRange | undefined,
  key: string,
): GateCell | undefined {
  if (range === undefined) return undefined;
  if ('key' in range) return range.key === key ? range.cell : undefined;
  return range.get(key);
}
