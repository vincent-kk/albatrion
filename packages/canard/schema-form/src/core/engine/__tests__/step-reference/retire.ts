import { arraySlots } from './arraySlots';
import { isArrayLeaf } from './isArrayLeaf';
import { isArrayTemplate } from './isArrayTemplate';
import type { Projection } from './project';
import { applyDepartureSources } from './retire/applyDepartureSources';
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
 * @param caller - Original slots after applying the caller's writes.
 * @param memory - Commit memory, pruned to live instances.
 * @param allocate - Allocator for inactive replacements of arrays.
 * @param automatic - Whether the operation applies inactive replacement values.
 * @param before - Previous commit supplied to an exit resolver.
 * @param switches - Commit policy for never-live writes and inactive resolver registrations.
 * @param recordFailure - Operation-local callback for resolver failures.
 */
export function retire(
  fields: Field[],
  snapshot: Projection,
  start: Map<number, Reading>,
  liveDuringSolve: ReadonlySet<number>,
  caller: Map<number, Slot>,
  memory: State['memory'],
  allocate: () => number,
  automatic: 'on' | 'off',
  before: State | undefined,
  switches: Pick<Switches, 'inactiveResolvers' | 'neverLiveReactionWrites'>,
  recordFailure: (failure: DeclarationFailure) => void,
): void {
  const keepNeverLive = switches.neverLiveReactionWrites === 'kept';
  const live = new Set<number>();
  for (const field of fields) {
    const { slot } = field;
    const reading = snapshot.bySlot.get(slot.id);
    if (reading?.isLive) {
      live.add(slot.id);
      if (
        slot.raw === undefined &&
        field.itemIndex !== undefined &&
        field.itemIndex < (field.parent?.slot.itemCount ?? 0) &&
        isArrayLeaf(reading.types)
      )
        slot.raw = null;
      continue;
    }
    if (
      start.get(slot.instance)?.isLive ||
      (keepNeverLive && !liveDuringSolve.has(slot.instance))
    )
      continue;
    const original = caller.get(slot.id);
    slot.raw = original?.raw;
    if (isArrayTemplate(field.template)) {
      slot.itemCount = original?.itemCount;
      const items =
        (original && arraySlots(original)) ??
        new Map(
          [...arraySlots(slot)].filter(
            ([key]) => Number(key) < (field.template.prefixItems?.length ?? 0),
          ),
        );
      const restoredItems = keepNeverLive
        ? restoreChildSlots(items, arraySlots(slot))
        : items;
      if (slot.itemChildren) {
        slot.objectSource = original?.objectSource;
        if (original)
          slot.children = keepNeverLive
            ? restoreChildSlots(original.children, slot.children)
            : original.children;
        slot.itemChildren = restoredItems;
      } else slot.children = restoredItems;
    }
  }
  if (automatic === 'on' && before)
    applyDepartureSources(
      fields,
      live,
      start,
      before,
      allocate,
      switches.inactiveResolvers,
      recordFailure,
    );
  for (const key of memory.keys.keys())
    if (!live.has(key)) memory.keys.delete(key);
  for (const key of memory.marks) if (!live.has(key)) memory.marks.delete(key);
}

/**
 * Restore the caller's layout while letting each surviving child settle its own source.
 * @param caller - Slots at the caller's positions or names.
 * @param working - Slots left by the final Solve.
 * @returns The caller's membership with current slots at matching identities.
 */
function restoreChildSlots(
  caller: ReadonlyMap<string, Slot>,
  working: ReadonlyMap<string, Slot>,
): Map<string, Slot> {
  return new Map(
    [...caller].map(([key, before]) => {
      const after = working.get(key);
      return [key, after?.id === before.id ? after : before];
    }),
  );
}
