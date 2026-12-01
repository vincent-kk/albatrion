import { arraySlots } from './arraySlots';
import { isRecord } from './isRecord';
import type { Slot, Value } from './types';

/**
 * Expose retained data, with own object presence and full raw array values.
 * A surviving union reads its own stored source across selected-kind changes.
 * @param slot - Source slot from the current operation or its checkpoint.
 * @param includeChildren - Also reconstruct the raw children of an array item.
 * @param selected - Selected layout when separate node types share a storage slot.
 * @returns Raw input with no visibility filter or type conversion applied.
 */
export function keptSource(
  slot: Slot,
  includeChildren = false,
  selected?: 'object' | 'array',
): Value {
  if (slot.isOpaque) return slot.raw;
  let raw = slot.raw;
  if (
    slot.itemChildren &&
    slot.nodeType !== 'union' &&
    (raw === undefined || Array.isArray(raw) || isRecord(raw))
  ) {
    if (selected === 'object') raw = slot.objectSource;
    else if (selected === 'array') {
      if (slot.itemCount === undefined) raw = undefined;
      else if (!Array.isArray(raw)) raw = [];
    }
  }
  if (Array.isArray(raw) && slot.itemCount !== undefined) {
    const extras = raw;
    return Array.from({ length: slot.itemCount }, (_, index) => {
      const child = arraySlots(slot).get(String(index));
      return child ? keptSource(child, true) : extras[index];
    });
  }
  if (!includeChildren || !isRecord(raw)) return raw;
  const entries = [...Object.entries(raw)];
  for (const [name, child] of slot.children) {
    const value = keptSource(child, true);
    if (value !== undefined) entries.push([name, value]);
  }
  return Object.fromEntries(entries);
}
