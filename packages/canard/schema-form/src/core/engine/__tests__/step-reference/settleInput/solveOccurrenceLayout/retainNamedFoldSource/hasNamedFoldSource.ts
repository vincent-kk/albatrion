import type { Slot } from '../../../types';

/**
 * Read whether a named property or one of its named descendants retains a source.
 * @param slot - Source slot at a named property of the outgoing fold.
 * @returns Whether the named property carries retained data.
 */
export function hasNamedFoldSource(slot: Slot): boolean {
  return (
    slot.raw !== undefined ||
    slot.objectSource !== undefined ||
    slot.itemCount !== undefined ||
    [...slot.children.values()].some(hasNamedFoldSource)
  );
}
