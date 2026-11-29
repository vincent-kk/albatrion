import { atOrBelow } from './atOrBelow';
import { isArrayLeaf } from './isArrayLeaf';
import { isArrayTemplate } from './isArrayTemplate';
import type { Projection } from './project';
import { resolveInactiveSource } from './retire/resolveInactiveSource';
import { shouldUnsetOnDeparture } from './retire/shouldUnsetOnDeparture';
import type {
  DeclarationFailure,
  Field,
  InactiveResolver,
  Reading,
  Slot,
  State,
} from './types';
import { writeSource } from './writeSource';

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
    const reading = snapshot.readings.get(field.path);
    if (reading?.isLive) {
      live.add(slot.id);
      if (
        slot.raw === undefined &&
        Number(field.name) < (field.parent?.slot.itemCount ?? 0) &&
        isArrayLeaf(field, reading.types)
      )
        slot.raw = null;
      continue;
    }
    if (start.get(slot.instance)?.isLive) continue;
    const original = caller.get(slot.id);
    slot.raw = original?.raw;
    if (isArrayTemplate(field.template)) {
      slot.itemCount = original?.itemCount;
      slot.children =
        original?.children ??
        new Map(
          [...slot.children].filter(
            ([key]) => Number(key) < (field.template.prefixItems?.length ?? 0),
          ),
        );
    }
  }
  const treated: string[] = [];
  for (const field of automatic === 'on' ? fields : []) {
    const { slot } = field;
    if (live.has(slot.id) || !start.get(slot.instance)?.isLive) continue;
    if (treated.some((path) => atOrBelow(path, field.path))) continue;
    const facets = before?.departureSettings?.get(slot.instance);
    const shouldUnset = shouldUnsetOnDeparture(
      before,
      field,
      facets?.unsetOnInactive,
      recordFailure,
    );
    const inactiveValue = shouldUnset
      ? undefined
      : resolveInactiveSource(
          before,
          field,
          facets?.inactiveValue,
          facets?.inactiveValuePath,
          listeners?.get(slot.instance),
          recordFailure,
        );
    if (shouldUnset || inactiveValue !== undefined) {
      writeSource(
        slot,
        field.template,
        {
          path: '',
          value: inactiveValue,
        },
        { before: new Map(), allocate, lineage: new Map() },
      );
      treated.push(field.path);
    }
  }
  for (const key of memory.keys.keys())
    if (!live.has(key)) memory.keys.delete(key);
  for (const key of memory.marks) if (!live.has(key)) memory.marks.delete(key);
}
