import { readEntry, readRow } from '../../../../blueprintInput';
import type { FieldNodeRecord, Publication } from '../../../../../record';
import type { OccurrenceRef, Reading } from '../../../../types/engineContract/formEngine';
import type { RecordBinding } from '../../../types/recordBinding';
import { bindSelectedTemplate } from '../../record/bindSelectedTemplate';
import { createPublishedChild } from '../../record/createPublishedChild';

/**
 * Bind the record of a lifetime that begins or continues as entering (definition table R1, R2, R23; plan-3 section 6
 * P3): an arriving lifetime without a record gets one under its parent's record (parents arrive first) through its
 * edge's child entry; the record takes the row and strategy of its reading and enters the publication.
 * @param binding - The root's binding; gains the new record.
 * @param ref - An arriving or reloaded lifetime.
 * @param reading - Its reading at the outcome's boundary.
 * @param delivery - The publication being assembled; the record joins its entered records.
 * @returns The bound record.
 * @throws Error when an arriving lifetime's parent has no record or its edge has no child entry
 */
export function bindLifetimeRecord<Self extends FieldNodeRecord<Self>>(binding: RecordBinding<Self>, ref: OccurrenceRef, reading: Reading, delivery: Publication<Self>): Self {
  let node = binding.records.get(ref);
  if (!node) {
    const parent = reading.parentRef === undefined ? undefined : binding.records.get(reading.parentRef);
    const entry = readEntry(reading.edge);
    if (!parent || !entry) throw new Error(`No parent record or child entry for an arriving lifetime at /${reading.segments.join('/')}`);
    node = createPublishedChild(parent, entry, false);
    binding.records.set(ref, node);
    binding.refs.set(node, ref);
  }
  bindSelectedTemplate(node, readRow(reading), false, reading.strategy);
  delivery.enteredNodes.add(node);
  return node;
}
