import type { SlotEntry } from '../../../types/slot';

/**
 * List the declarations of the field that lead to a declaration of its address.
 * @param entry - The declaration; one of the field itself is its own owner.
 * @returns Their ids, each once.
 */
export function listOwners(entry: SlotEntry): readonly number[] {
  const reached = new Set([entry]);
  const owners = new Set<number>();
  // The set grows while it is read: a declaration reached leads to those that hold it.
  for (const { declaration, ways } of reached)
    for (const { from } of ways)
      if (from) reached.add(from);
      else owners.add(declaration.id);
  return [...owners];
}
