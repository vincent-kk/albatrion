import {
  JSONPointer as $,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

/**
 * Rewrite the written pointers of an earlier batch member to the addresses after a relocation (touches of earlier
 * members of a batch are matched through `relocations`): a pointer at or below a moved address
 * takes the moved address's current pointer, the rest of it unchanged; any other pointer stays.
 * @param writes - The member's written pointers, each with its whole-write mark.
 * @param moves - Previous pointer to current pointer of every relocated lifetime.
 * @returns The rewritten pointers, in the same order.
 */
export function relocateRefreshWrites(
  writes: ReadonlyMap<string, boolean>,
  moves: ReadonlyMap<string, string>,
): Map<string, boolean> {
  const relocated = new Map<string, boolean>();
  for (const [pointer, isWhole] of writes) {
    let at = pointer;
    while (at && !moves.has(at)) at = resolvePointer(at, $.Parent);
    relocated.set(
      at ? moves.get(at)! + pointer.slice(at.length) : pointer,
      isWhole,
    );
  }
  return relocated;
}
