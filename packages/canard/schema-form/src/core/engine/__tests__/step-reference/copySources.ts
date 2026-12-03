import { createLineage } from './createLineage';
import { copyWriteInput } from './settleInput/copyWriteInput';
import type { Slot } from './types';

/**
 * Copy owned source storage for a trial or checkpoint.
 * @param slot - Source tree to copy.
 * @returns Separate slots and mutable containers, with opaque source values retained.
 */
export function copySources(slot: Slot): Slot {
  const sources: Slot = {
    ...slot,
    raw: copyWriteInput(slot.raw),
    children: copyChildren(slot.children),
    lineage: createLineage([slot.lineage]),
  };
  if (slot.itemChildren) sources.itemChildren = copyChildren(slot.itemChildren);
  return sources;
}

/**
 * Copy the storage of each child at its current position.
 * @param children - Storage keyed by property name or array position.
 * @returns Independent children in the same order.
 */
function copyChildren(children: ReadonlyMap<string, Slot>): Map<string, Slot> {
  return new Map(
    Array.from(children, ([name, slot]) => [name, copySources(slot)]),
  );
}
