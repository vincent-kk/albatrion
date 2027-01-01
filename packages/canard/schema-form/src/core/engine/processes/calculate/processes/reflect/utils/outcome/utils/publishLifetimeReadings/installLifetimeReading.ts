import { readRow } from '../../../../../../structures/contract/utils/rows/readRow';
import { bindSelectedTemplate } from '../../../record/bindSelectedTemplate';
import type { FieldNodeRecord, Publication } from '../../../../../../../../structures/record';
import type { Calculator, OccurrenceRef } from '../../../../../../structures/contract/types/calculator';
import type { PublishedLifetimes } from '../../../../types/publishedLifetimes';
import type { RecordBinding } from '../../../../../../structures/binding/types/recordBinding';
import { bindLifetimeRecord } from '../bindLifetimeRecord';
import { publishReadingFields } from '../publishReadingFields';
import { noteReshape } from '../../../validation/noteReshape';
import { noteStrategy } from './installLifetimeReading/noteStrategy';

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
export function installLifetimeReading<Self extends FieldNodeRecord<Self>>(engine: Calculator, ref: OccurrenceRef, isEntering: boolean, binding: RecordBinding<Self>,
  delivery: Publication<Self>, published: PublishedLifetimes<Self>): void {
  const reading = engine.read(ref)!;
  const previous = binding.readings.get(ref);
  if (!isEntering && previous === reading) return;
  const node = isEntering ? bindLifetimeRecord(binding, ref, reading, delivery) : binding.records.get(ref)!;
  if (!isEntering && previous && previous.strategy !== reading.strategy)
    noteStrategy(delivery, node, previous.strategy);
  if (!isEntering && previous && (previous.edge !== reading.edge || previous.typedEdge !== reading.typedEdge || previous.selections !== reading.selections || previous.placeTypes !== reading.placeTypes))
    bindSelectedTemplate(node, readRow(reading), reading.strategy);
  noteReshape(node, reading, isEntering ? undefined : previous);
  publishReadingFields(node, reading, previous, isEntering, engine, binding, delivery);
  if (previous?.childRefs !== reading.childRefs && (reading.childRefs || node.children)) published.relinked.push(published.nodes.length);
  published.nodes.push(node);
  published.readings.push(reading);
  binding.readings.set(ref, reading);
}
