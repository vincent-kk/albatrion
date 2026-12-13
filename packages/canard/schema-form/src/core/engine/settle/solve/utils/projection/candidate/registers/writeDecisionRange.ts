import type { DecisionRange, GateCell } from '../../../../types/checkpointRegister';

/**
 * Install one decision while borrowing the range's unchanged cells.
 * @param range - Prior cells at this host
 * @param key - Bound condition to install or withdraw
 * @param cell - New decision, absent when the occurrence no longer supplies one
 * @param isPrivate - Whether this editor may mutate a shared-host map
 * @returns The host's next range, absent once its last gate is withdrawn
 */
export function writeDecisionRange(
  range: DecisionRange | undefined,
  key: string,
  cell: GateCell | undefined,
  isPrivate: boolean,
): DecisionRange | undefined {
  if (!range || ('key' in range && range.key === key))
    return cell && { key, cell };
  if ('key' in range)
    return cell ? new Map([[range.key, range.cell], [key, cell]]) : range;
  const decisions = isPrivate ? range : new Map(range);
  if (cell) decisions.set(key, cell);
  else decisions.delete(key);
  if (decisions.size > 1) return decisions;
  for (const [remainingKey, remainingCell] of decisions)
    return { key: remainingKey, cell: remainingCell };
  return undefined;
}
