import type { FieldNodeRecord, Publication } from '../../../../../record';
import type { FormEngine, OccurrenceRef } from '../../../../types/engineContract/formEngine';
import type { SettledOutcome } from '../../../../types/engineContract/operationOutcome';
import type { PublishedLifetimes } from '../../../types/publishedLifetimes';
import type { RecordBinding } from '../../../types/recordBinding';
import { bindLifetimeRecord } from './bindLifetimeRecord';
import { publishReadingFields } from './publishReadingFields';

/**
 * Install the readings of one outcome (plan-3 section 6 P3 and P4): one pass in ascending lifetime order over the
 * entering lifetimes (arrivals and reloads, disjoint by definition) merged with `readingChanges`, a lifetime in both
 * taken once as entering. Each lifetime is read once: its record is bound or found, its fields installed against the
 * reading installed before, and the new reading recorded as installed. Arrivals list parents first and a parent's ref
 * is below its children's, so the parent's record exists when a child is bound.
 * @param engine - The engine at the outcome's boundary.
 * @param outcome - The settled outcome.
 * @param binding - The root's binding; gains records and installed readings.
 * @param delivery - The publication being assembled.
 * @returns The published records and readings by index, and the indexes whose child list changed.
 */
export function publishLifetimeReadings<Self extends FieldNodeRecord<Self>>(engine: FormEngine, outcome: SettledOutcome, binding: RecordBinding<Self>, delivery: Publication<Self>): PublishedLifetimes<Self> {
  const entering = outcome.arrivals.concat(outcome.reloads).sort(compareRefs);
  const changes = outcome.readingChanges.slice().sort(compareRefs);
  const published: PublishedLifetimes<Self> = { nodes: [], readings: [], relinked: [] };
  let last = -1;
  for (let i = 0, j = 0; i < entering.length || j < changes.length;) {
    const isEntering = j >= changes.length || (i < entering.length && entering[i] <= changes[j]);
    const ref = isEntering ? entering[i++] : changes[j++];
    if (ref === last) continue;
    last = ref;
    const reading = engine.read(ref)!;
    const previous = binding.readings.get(ref);
    const node = isEntering ? bindLifetimeRecord(binding, ref, reading, delivery) : binding.records.get(ref)!;
    publishReadingFields(node, reading, previous, isEntering, binding, delivery);
    if (reading.childRefs && previous?.childRefs !== reading.childRefs) published.relinked.push(published.nodes.length);
    published.nodes.push(node);
    published.readings.push(reading);
    binding.readings.set(ref, reading);
  }
  return published;
}

function compareRefs(left: OccurrenceRef, right: OccurrenceRef): number {
  return left - right;
}
