import {
  FIELD_RECORD_IS_ACTIVE,
  FIELD_RECORD_IS_VISIBLE,
} from '@/schema-form/core/engine/foundations/constants/fieldRecordProperty';

import { captureFieldNodeChange, FieldNodeEventType, markFieldNodeEvent } from '../../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../../structures/record';
import type { Calculator, Reading } from '../../../../../structures/contract/types/calculator';
import type { RecordBinding } from '../../../../../structures/binding/types/recordBinding';
import {
  FIELD_RECORD_OUTPUT_VALUE,
  FIELD_RECORD_VALUE,
} from '../../../constants/fieldRecordProperty';
import { publishSchemaFields } from './publishReadingFields/publishSchemaFields';

/**
 * Install a reading's fields on its record (the `Reading` members), one step per member whose identity differs
 * from the reading installed last (`Reading`'s identity promise: the engine keeps an unchanged member's object, so
 * identity is the model's equality and nothing is compared by content): active for an entering lifetime; value and output; source and
 * extras together; item count; the three flags; the required mark (UpdateControlledProperties marked at once on a
 * delivered record); the schema facts through `publishSchemaFields`. With no reading installed before, each member is
 * compared with the record's held field. A record whose required mark or captured fields changed joins the publication's changed records.
 * @param node - The record bound to the reading's lifetime.
 * @param reading - The lifetime's reading at the outcome's boundary.
 * @param previous - The reading installed last on the record; undefined for a record that installed none.
 * @param isEntering - Whether the lifetime arrives or reloads (`arrivals`, `reloads`).
 * @param engine - The engine at the outcome's boundary, which tells where the rows of a tuple stand.
 * @param binding - The root's binding; its memos serve the schema facts.
 * @param delivery - The publication being assembled.
 */
export function publishReadingFields<Self extends FieldNodeRecord<Self>>(node: Self, reading: Reading, previous: Reading | undefined, isEntering: boolean, engine: Calculator, binding: RecordBinding<Self>, delivery: Publication<Self>): void {
  publishSchemaFields(node, reading, previous, engine, binding);
  if (isEntering) node.isActive = captureFieldNodeChange(node, FIELD_RECORD_IS_ACTIVE, true);
  if (!Object.is(previous ? previous.value : node.__value__, reading.value)) node.__value__ = captureFieldNodeChange(node, FIELD_RECORD_VALUE, reading.value);
  if (!Object.is(previous ? previous.output : node.__outputValue__, reading.output))
    node.__outputValue__ = captureFieldNodeChange(node, FIELD_RECORD_OUTPUT_VALUE, reading.output);
  if (!Object.is(previous ? previous.source : node.source, reading.source) || (previous ? previous.extras : node.extras) !== reading.extras) {
    node.source = reading.source;
    node.extras = reading.extras;
  }
  node.__itemCount__ = reading.itemCount;
  if (previous?.isVisible !== reading.isVisible) node.isVisible = captureFieldNodeChange(node, FIELD_RECORD_IS_VISIBLE, reading.isVisible);
  if (previous?.isReadOnly !== reading.isReadOnly) node.isReadOnly = captureFieldNodeChange(node, 'isReadOnly', reading.isReadOnly);
  if (previous?.isDisabled !== reading.isDisabled) node.isDisabled = captureFieldNodeChange(node, 'isDisabled', reading.isDisabled);
  const hasRequiredChange = node.isRequired !== reading.isRequired;
  if (hasRequiredChange) {
    node.isRequired = reading.isRequired;
    if (node.__isDeliveryInitialized__) markFieldNodeEvent(node, FieldNodeEventType.UpdateControlledProperties);
  }
  if (hasRequiredChange || node.__deliveryChanges__) delivery.changedNodes.add(node);
}
