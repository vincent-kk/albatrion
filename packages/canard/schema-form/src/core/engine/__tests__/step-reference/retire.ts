import { isArrayLeaf } from './isArrayLeaf';
import type { Projection } from './project';
import { replaceOwnSource } from './replaceOwnSource';
import { installTerminalSources } from './retire/installTerminalSources';
import { restoreMiddleSources } from './retire/restoreMiddleSources';
import type { Field, Reading, Slot, State } from './types';

/**
 * Apply the operation boundary's liveness policy after the final Solve.
 * @param fields - Current fields and storage.
 * @param snapshot - Final settled readings and selection.
 * @param start - Prior committed readings by logical instance.
 * @param liveDuringSolve - Lifetimes live in a completed solution of this operation.
 * @param caller - Original source tree after applying the caller’s writes.
 * @param memory - Commit memory, pruned to live instances.
 */
export function retire(
  fields: Field[],
  snapshot: Projection,
  start: Map<number, Reading>,
  liveDuringSolve: ReadonlySet<number>,
  caller: Slot,
  memory: State['memory'],
): void {
  const surviving = installTerminalSources(fields, snapshot, memory);
  const root = surviving[0];
  if (root)
    restoreMiddleSources(root, caller, start, liveDuringSolve, snapshot);
  const live = new Set<number>();
  for (const field of surviving) {
    const { slot } = field;
    const reading = snapshot.bySlot.get(slot.id);
    if (!reading?.isLive) continue;
    live.add(slot.id);
    if (
      slot.raw === undefined &&
      field.itemIndex !== undefined &&
      // decisions.md: “The length of an array is the array's”.
      field.itemIndex < (field.parent?.slot.itemCount ?? 0) &&
      isArrayLeaf(reading.types)
    )
      replaceOwnSource(slot, null);
  }
  for (const key of memory.keys.keys())
    if (!live.has(key)) memory.keys.delete(key);
  for (const key of memory.marks) if (!live.has(key)) memory.marks.delete(key);
}
