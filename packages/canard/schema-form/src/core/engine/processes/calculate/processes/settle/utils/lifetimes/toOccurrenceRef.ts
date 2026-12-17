import type { OccurrenceRef } from '../../../../structures/contract/types/calculator';

/**
 * Name an occurrence as the lifetime it is: in the compiled scope (no array, no gate) every field occurrence is one
 * lifetime from the mount on, so its id is its reference.
 * @param id - A field occurrence id.
 * @returns The lifetime reference.
 * @throws RangeError when the id is not a non-negative integer
 */
export function toOccurrenceRef(id: number): OccurrenceRef {
  if (!isOccurrenceId(id)) throw new RangeError(`Not an occurrence id: ${id}`);
  return id;
}

function isOccurrenceId(id: number): id is OccurrenceRef {
  return Number.isInteger(id) && id >= 0;
}
