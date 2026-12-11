import type { EffectiveSchema } from '../../../../../blueprint';
import { describeSchema, readDeclarationIds } from '../../../../blueprintInput';
import { captureFieldNodeChange, FieldNodeEventType, markFieldNodeEvent } from '../../../../../record';
import type { FieldNodeRecord, Publication } from '../../../../../record';
import type { Reading } from '../../../../types/engineContract/formEngine';
import type { RecordBinding } from '../../../types/recordBinding';
import { isSameEffectiveSchema } from '../../record/isSameEffectiveSchema';

/**
 * Install a reading's fields on its record (definition table R3 to R11), one step per member whose identity differs
 * from the reading installed last (correction I1: the engine keeps an unchanged member's object, so identity is the
 * model's equality and nothing is compared by content): active for an entering lifetime; value and output; source and
 * extras together; item count; the three flags; the required mark (UpdateControlledProperties marked at once on a
 * delivered record); the effective schema (the held envelope kept while equal in content, correction 14) and the
 * selected declaration identities. With no reading installed before, each member is compared with the record's held
 * field. A record whose required mark or captured fields changed joins the publication's changed records.
 * @param node - The record bound to the reading's lifetime.
 * @param reading - The lifetime's reading at the outcome's boundary.
 * @param previous - The reading installed last on the record; undefined for a record that installed none.
 * @param isEntering - Whether the lifetime arrives, resumes or reloads (R3).
 * @param binding - The root's binding; memoizes `describeSchema` and `readDeclarationIds`.
 * @param delivery - The publication being assembled.
 */
export function publishReadingFields<Self extends FieldNodeRecord<Self>>(node: Self, reading: Reading, previous: Reading | undefined, isEntering: boolean, binding: RecordBinding<Self>, delivery: Publication<Self>): void {
  if (!previous || previous.edge !== reading.edge || previous.selections !== reading.selections || previous.kinds !== reading.kinds) {
    node.__selectedDeclarationIds__ = readIds(binding, reading);
    const schema = readSchema(binding, reading);
    if (node.__schema__ !== schema && !(node.__schema__ && isSameEffectiveSchema(node.__schema__, schema)))
      node.__schema__ = captureFieldNodeChange(node, '__schema__', schema);
  }
  if (isEntering) node.isActive = captureFieldNodeChange(node, 'isActive', true);
  if (!Object.is(previous ? previous.value : node.__value__, reading.value)) node.__value__ = captureFieldNodeChange(node, '__value__', reading.value);
  if (!Object.is(previous ? previous.output : node.__outputValue__, reading.output))
    node.__outputValue__ = captureFieldNodeChange(node, '__outputValue__', reading.output);
  if (!Object.is(previous ? previous.source : node.source, reading.source) || (previous ? previous.extras : node.extras) !== reading.extras) {
    node.source = reading.source;
    node.extras = reading.extras;
  }
  node.__itemCount__ = reading.itemCount;
  if (previous?.isVisible !== reading.isVisible) node.isVisible = captureFieldNodeChange(node, 'isVisible', reading.isVisible);
  if (previous?.isReadOnly !== reading.isReadOnly) node.isReadOnly = captureFieldNodeChange(node, 'isReadOnly', reading.isReadOnly);
  if (previous?.isDisabled !== reading.isDisabled) node.isDisabled = captureFieldNodeChange(node, 'isDisabled', reading.isDisabled);
  const requiredChanged = node.isRequired !== reading.isRequired;
  if (requiredChanged) {
    node.isRequired = reading.isRequired;
    if (node.__isDeliveryInitialized__) markFieldNodeEvent(node, FieldNodeEventType.UpdateControlledProperties);
  }
  if (requiredChanged || node.__deliveryChanges__) delivery.changedNodes.add(node);
}

function readSchema<Self extends FieldNodeRecord<Self>>(binding: RecordBinding<Self>, reading: Reading): EffectiveSchema {
  const held = binding.schemas.get(reading.edge);
  if (held && held.selections === reading.selections && held.kinds === reading.kinds) return held.schema;
  const schema = describeSchema(reading);
  binding.schemas.set(reading.edge, { selections: reading.selections, kinds: reading.kinds, schema });
  return schema;
}

function readIds<Self extends FieldNodeRecord<Self>>(binding: RecordBinding<Self>, reading: Reading): readonly number[] {
  const held = binding.declarationIds.get(reading.selections);
  if (held) return held;
  const ids = readDeclarationIds(reading.selections);
  binding.declarationIds.set(reading.selections, ids);
  return ids;
}
