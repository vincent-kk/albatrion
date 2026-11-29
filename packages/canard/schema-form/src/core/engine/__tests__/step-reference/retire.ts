import { arraySlots } from './arraySlots';
import { isArrayLeaf } from './isArrayLeaf';
import { isArrayTemplate } from './isArrayTemplate';
import type { Projection } from './project';
import { applyDepartureSources } from './retire/applyDepartureSources';
import type {
  DeclarationFailure,
  Field,
  InactiveResolver,
  Reading,
  Slot,
  State,
} from './types';

/**
 * Apply the operation boundary's liveness policy after the final Solve.
 * @param fields - Current fields and storage.
 * @param snapshot - Final settled readings and selection.
 * @param start - Prior committed readings by logical instance.
 * @param caller - Original slots after applying the caller's writes.
 * @param memory - Commit memory, pruned to live instances.
 * @param allocate - Allocator for inactive replacements of arrays.
 * @param automatic - Whether the operation applies inactive replacement values.
 * @param before - Previous commit supplied to an exit resolver.
 * @param listeners - Form's instance-specific inactive resolvers.
 * @param recordFailure - Operation-local callback for resolver failures.
 */
export function retire(
  fields: Field[],
  snapshot: Projection,
  start: Map<number, Reading>,
  caller: Map<number, Slot>,
  memory: State['memory'],
  allocate: () => number,
  automatic: 'on' | 'off',
  before: State | undefined,
  listeners: ReadonlyMap<number, readonly InactiveResolver[]> | undefined,
  recordFailure: (failure: DeclarationFailure) => void,
): void {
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
    if (start.get(slot.instance)?.isLive) continue;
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
      if (slot.itemChildren) {
        slot.objectSource = original?.objectSource;
        if (original) slot.children = original.children;
        slot.itemChildren = items;
      } else slot.children = items;
    }
  }
  if (automatic === 'on' && before)
    applyDepartureSources(
      fields,
      live,
      start,
      before,
      allocate,
      listeners,
      recordFailure,
    );
  for (const key of memory.keys.keys())
    if (!live.has(key)) memory.keys.delete(key);
  for (const key of memory.marks) if (!live.has(key)) memory.marks.delete(key);
}
