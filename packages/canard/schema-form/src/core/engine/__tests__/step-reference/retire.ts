import { isArrayLeaf } from './isArrayLeaf';
import type { Projection } from './project';
import { replaceOwnSource } from './replaceOwnSource';
import { applyDepartureSources } from './retire/applyDepartureSources';
import { installTerminalSources } from './retire/installTerminalSources';
import { restoreMiddleSources } from './retire/restoreMiddleSources';
import type {
  DeclarationFailure,
  Field,
  Reading,
  Slot,
  State,
  Switches,
} from './types';

/**
 * Apply the operation boundary's liveness policy after the final Solve.
 * @param fields - Current fields and storage.
 * @param snapshot - Final settled readings and selection.
 * @param start - Prior committed readings by logical instance.
 * @param liveDuringSolve - Lifetimes live in a completed solution of this operation.
 * @param caller - Original source tree after applying the caller’s writes.
 * @param memory - Commit memory, pruned to live instances.
 * @param allocate - Allocator for inactive replacements of arrays.
 * @param automatic - Whether the operation applies inactive replacement values.
 * @param before - Previous commit supplied to an exit resolver.
 * @param switches - Inactive resolver registrations.
 * @param recordFailure - Operation-local callback for resolver failures.
 * @returns Array fields whose item slots end at departure.
 */
export function retire(
  fields: Field[],
  snapshot: Projection,
  start: Map<number, Reading>,
  liveDuringSolve: ReadonlySet<number>,
  caller: Slot,
  memory: State['memory'],
  allocate: () => number,
  automatic: 'on' | 'off',
  before: State | undefined,
  switches: Pick<Switches, 'inactiveResolvers'>,
  recordFailure: (failure: DeclarationFailure) => void,
): Field[] {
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
      field.itemIndex <
        Math.max(
          field.parent?.slot.itemCount ?? 0,
          field.parent?.slot.retainedItemCount ?? 0,
        ) &&
      isArrayLeaf(reading.types)
    )
      replaceOwnSource(slot, null);
  }
  const departedArrays =
    automatic === 'on' && before
      ? applyDepartureSources(
          surviving,
          live,
          start,
          before,
          allocate,
          switches.inactiveResolvers,
          recordFailure,
        )
      : [];
  for (const key of memory.keys.keys())
    if (!live.has(key)) memory.keys.delete(key);
  for (const key of memory.marks) if (!live.has(key)) memory.marks.delete(key);
  return departedArrays;
}
