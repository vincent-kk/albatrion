import type { SlotEntry } from '../../../types/slot';

/**
 * List the declarations of the field that lead to a declaration of its address. What leads to its holder leads to it, so each
 * declaration is asked once, however deep it lies.
 * @param entry - The declaration, which keeps the answer; one of the field itself is its own owner.
 * @returns Their ids, each once.
 */
export function listOwners(entry: SlotEntry): readonly number[] {
  if (entry.owners) return entry.owners;
  const { declaration, ways } = entry;
  const lists = ways.map(({ from }) => (from ? listOwners(from) : [declaration.id]));
  return (entry.owners = lists.length === 1 ? lists[0] : [...new Set(lists.flat())]);
}
