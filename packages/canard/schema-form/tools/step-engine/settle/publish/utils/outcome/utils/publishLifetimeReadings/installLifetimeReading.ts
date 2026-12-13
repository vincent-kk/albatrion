import { readRow } from '../../../../../blueprintInput';
import { bindSelectedTemplate } from '../../../record/bindSelectedTemplate';
import type { FieldNodeRecord, Publication } from '../../../../../../record';
import type { FormEngine, OccurrenceRef } from '../../../../../types/engineContract/formEngine';
import type { PublishedLifetimes } from '../../../../types/publishedLifetimes';
import type { RecordBinding } from '../../../../types/recordBinding';
import { bindLifetimeRecord } from '../bindLifetimeRecord';
import { publishReadingFields } from '../publishReadingFields';

/**
 * Install one lifetime's current reading on its record (phases P3 and P4): an entering lifetime's record is
 * bound, a continuing one's found; the fields are installed against the reading installed before, the record is listed
 * as published (and as relinked when its `childRefs` differs by identity), and the reading is recorded as installed. A
 * continuing lifetime whose current reading is already installed is skipped.
 * @param engine - The engine at the outcome's boundary.
 * @param ref - The lifetime.
 * @param isEntering - Whether it arrives or reloads (`arrivals`, `reloads`).
 * @param binding - The root's binding; gains the record and the installed reading.
 * @param delivery - The publication being assembled.
 * @param published - The lifetimes published so far; gains this one.
 */
export function installLifetimeReading<Self extends FieldNodeRecord<Self>>(engine: FormEngine, ref: OccurrenceRef, isEntering: boolean, binding: RecordBinding<Self>,
  delivery: Publication<Self>, published: PublishedLifetimes<Self>): void {
  const reading = engine.read(ref)!;
  const previous = binding.readings.get(ref);
  if (!isEntering && previous === reading) return;
  const node = isEntering ? bindLifetimeRecord(binding, ref, reading, delivery) : binding.records.get(ref)!;
  if (!isEntering && previous && (previous.edge !== reading.edge || previous.typedEdge !== reading.typedEdge || previous.selections !== reading.selections))
    bindSelectedTemplate(node, readRow(reading), reading.edge.kind === "item" || reading.edge.kind === "prefix", reading.strategy);
  publishReadingFields(node, reading, previous, isEntering, binding, delivery);
  if (reading.childRefs && previous?.childRefs !== reading.childRefs) published.relinked.push(published.nodes.length);
  published.nodes.push(node);
  published.readings.push(reading);
  binding.readings.set(ref, reading);
}
