import type { Slot, State } from '../../../types';

/**
 * Translate the reference's marked storage owners to its own lifetime IDs.
 * @param state - Reference state after the boundary.
 * @returns Marked field identities, local to this reference form.
 */
export function readReferenceMarks(state: State): ReadonlySet<number> {
  const marked = new Set<number>();
  const pending: Slot[] = [state.sources];
  while (pending.length) {
    const slot = pending.pop();
    if (slot === undefined) break;
    if (state.memory.marks.has(slot.id)) marked.add(slot.instance);
    pending.push(
      ...slot.children.values(),
      ...(slot.itemChildren?.values() ?? []),
    );
  }
  return marked;
}
