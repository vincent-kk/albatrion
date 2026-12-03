import { atOrBelow } from '../../atOrBelow';
import type { Projection } from '../../project';
import type { Field, Lineage, Slot, Value } from '../../types';
import { openingSource } from '../openingSource';
import type { OpeningSource } from '../openingSource';

/**
 * Distribute opaque sources to branches selected in the current projection.
 * @param fields - Working layout whose opaque slots may be opened.
 * @param projection - Current complete reading of that layout.
 * @param allocate - Allocator for newly encountered child slots.
 * @param openings - Saved terminal payloads available for rollback.
 * @param openingSources - Exact source portions used by the entering slots.
 * @param lineage - Ancestry of the effective writes in this step.
 * @param reads - Loop inputs that need the layout before evaluation, when supplied.
 * @returns Whether source distribution changed the working layout.
 */
export function openProjectedBranches(
  fields: readonly Field[],
  projection: Projection,
  allocate: () => number,
  openings: Map<number, OpeningSource>,
  openingSources: WeakMap<Slot, Value>,
  lineage: Lineage,
  reads?: readonly string[],
): boolean {
  let hasOpened = false;
  for (const field of fields) {
    const { path, slot } = field;
    if (!slot.isOpaque) continue;
    const reading = projection.bySlot.get(slot.id);
    if (reading?.strategy !== 'branch') continue;
    if (
      reads &&
      !reads.some((read) => atOrBelow(path, read) || atOrBelow(read, path))
    )
      continue;
    openings.set(
      slot.id,
      openingSource(field, reading, allocate, openingSources, lineage),
    );
    hasOpened = true;
  }
  return hasOpened;
}
