import {
  EDGE_KIND_ITEM,
  EDGE_KIND_PREFIX,
} from '@/schema-form/core/engine/foundations/constants/edgeKind';

import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import { readEntry } from '../../schema/readEntry';
import { readRow } from '../../schema/readRow';
import type { FieldNodeRecord, Publication } from '../../../../../../../structures/record';
import type { OccurrenceRef, Reading } from '../../../../../structures/contract/types/calculator';
import type { RecordBinding } from '../../../../../structures/binding/types/recordBinding';
import { bindSelectedTemplate } from '../../record/bindSelectedTemplate';
import { createPublishedChild } from '../../record/createPublishedChild';
import { placeLifetimeRecord } from './placeLifetimeRecord';

/**
 * Bind the record of an arriving or reloaded lifetime (phase P3). The root binds the public form handle.
 * A new descendant is placed under its already bound parent through its
 * edge's child entry at its position (the last segment of its address); an item or prefix edge makes it an array item
 * (the product's flag: the address ends in a position, publishRecordReadings.ts:115, 132, which only item and prefix
 * bindings produce, prepareChildProjectionBindings.ts:64-79), named by that position; the
 * record takes the row and strategy of its reading and enters the publication.
 * @param binding - The root's binding; gains the new record.
 * @param ref - An arriving or reloaded lifetime.
 * @param reading - Its reading at the outcome's boundary.
 * @param delivery - The publication being assembled; the record joins its entered records.
 * @returns The bound record.
 * @throws Error when an arriving lifetime's parent has no record or its edge has no child entry
 */
export function bindLifetimeRecord<Self extends FieldNodeRecord<Self>>(binding: RecordBinding<Self>, ref: OccurrenceRef, reading: Reading, delivery: Publication<Self>): Self {
  const isItem = reading.edge.kind === EDGE_KIND_ITEM || reading.edge.kind === EDGE_KIND_PREFIX;
  const position = reading.segments[reading.segments.length - 1];
  let node = binding.records.get(ref);
  if (!node && reading.parentRef === undefined && reading.segments.length === 0) {
    node = delivery.root;
    binding.records.set(ref, node);
    binding.refs.set(node, ref);
  } else if (!node) {
    const parent = reading.parentRef === undefined ? undefined : binding.records.get(reading.parentRef);
    const entry = readEntry(reading.edge, isItem ? Number(position) : undefined);
    if (!parent || !entry) throw new Error(`No parent record or child entry for an arriving lifetime at ${joinPointer(reading.segments.map(String))}`);
    node = createPublishedChild(parent, entry);
    if (node.name !== String(position)) placeLifetimeRecord(node, reading.segments, parent, false, delivery);
    binding.records.set(ref, node);
    binding.refs.set(node, ref);
  }
  bindSelectedTemplate(node, readRow(reading), reading.strategy);
  delivery.enteredNodes.add(node);
  return node;
}
