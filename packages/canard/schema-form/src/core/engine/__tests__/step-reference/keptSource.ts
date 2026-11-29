import { isRecord } from './isRecord';
import type { Slot, Value } from './types';

/**
 * Expose retained data, with own object presence and full raw array values.
 * @param slot - Source slot from the current operation or its checkpoint.
 * @param includeChildren - Also reconstruct the raw children of an array item.
 * @returns Raw input with no visibility filter or type conversion applied.
 */
export function keptSource(slot: Slot, includeChildren = false): Value {
  if (Array.isArray(slot.raw) && slot.itemCount !== undefined)
    return Array.from({ length: slot.itemCount }, (_, index) => {
      const child = slot.children.get(String(index));
      return child ? keptSource(child, true) : undefined;
    });
  if (!includeChildren || !isRecord(slot.raw)) return slot.raw;
  const entries = [...Object.entries(slot.raw)];
  for (const [name, child] of slot.children) {
    const value = keptSource(child, true);
    if (value !== undefined) entries.push([name, value]);
  }
  return Object.fromEntries(entries);
}
