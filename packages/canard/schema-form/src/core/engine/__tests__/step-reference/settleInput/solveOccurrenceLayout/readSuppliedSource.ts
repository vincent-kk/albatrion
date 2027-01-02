import { arraySlots } from '../../arraySlots';
import { isRecord } from '../../isRecord';
import type { Slot, Value } from '../../types';

/**
 * Read the part of a working source supplied by the current write layer.
 * @param slot - Occurrence that received input.
 * @param supplied - Provenance recorded while installing the input.
 * @returns Input for an entering lifetime, excluding unsupplied descendants.
 */
export function readSuppliedSource(
  slot: Slot,
  supplied: WeakMap<Slot, 'whole' | 'descendant'>,
): Value {
  const mode = supplied.get(slot);
  if (!mode) return undefined;
  const { raw } = slot;
  if (slot.isOpaque) return raw;
  if (Array.isArray(raw)) {
    const result = mode === 'whole' ? raw.slice() : [];
    result.length = slot.itemCount ?? raw.length;
    for (const [name, child] of arraySlots(slot))
      if (supplied.has(child))
        result[Number(name)] = readSuppliedSource(child, supplied);
    return result;
  }
  if (!isRecord(raw)) return raw;
  const result = mode === 'whole' ? { ...raw } : {};
  for (const [name, child] of slot.children)
    if (supplied.has(child))
      Object.defineProperty(result, name, {
        configurable: true,
        enumerable: true,
        writable: true,
        value: readSuppliedSource(child, supplied),
      });
  return result;
}
