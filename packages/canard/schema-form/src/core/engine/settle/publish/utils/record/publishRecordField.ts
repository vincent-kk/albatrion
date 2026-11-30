import { isArray } from '@winglet/common-utils/filter';

import { mergeEffectiveSchema } from '../../../../blueprint';
import {
  FieldNodeEventType,
  captureFieldNodeChange,
  markFieldNodeEvent,
} from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind } from '../../../../types/value';
import { sameValue } from '../../../../utils/compute/sameValue';
import type { Publication } from '../../../../record';
import type { SettlementState } from '../../../types/settlementState';
import type { FieldReading } from '../../../types/solvedState';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';
import { reusePublishedValue } from './reusePublishedValue';

/**
 * Copy one committed field's readings, presentation flags and installed channels onto its node.
 * @param node - Public record for this field's live lifetime
 * @param field - Completed reading selected for publication
 * @param state - Installed source bindings of the selected checkpoint
 * @param context - Delivery workspace receiving only published changes
 */
export function publishRecordField<Self extends FieldNodeRecord<Self>>(
  node: Self,
  field: FieldReading,
  state: SettlementState,
  context: Publication<Self>,
): void {
  const ids = field.selectedDeclarationIds ?? [];
  const merged = mergeEffectiveSchema(node.blueprintNode, ids, {
    mode: 'runtime',
    isAtomic: node.runtime.blueprint.isAtomic,
  });
  const schema =
    field.hasTypeConflict && !merged.hasTypeConflict
      ? { ...merged, hasTypeConflict: true }
      : merged;
  const held = node.__schema__;
  node.__selectedDeclarationIds__ = ids;
  node.__schema__ = captureFieldNodeChange(
    node,
    '__schema__',
    reusePublishedValue([held], schema) === held ? held : schema,
  );
  node.isActive = captureFieldNodeChange(node, 'isActive', true);
  node.__value__ = captureFieldNodeChange(
    node,
    '__value__',
    reusePublishedValue([node.__value__], field.value),
  );
  node.__outputValue__ = captureFieldNodeChange(
    node,
    '__outputValue__',
    reusePublishedValue([node.__outputValue__, node.__value__], field.localOutput),
  );
  const source =
    field.slot === undefined ? undefined : state.sources.get(field.slot);
  const template = source && state.blueprint.nodes[source.template];
  const value =
    source?.rawContainer === 'object'
      ? source.object
      : source?.rawContainer === 'array' && template
        ? readInstalledSource(state.sources, template, source)
        : source?.value;
  const arrayEntries = source?.array?.rawExtras;
  const objectEntries = source?.object;
  const publishesArray =
    node.behavior.type === 'array' || field.isArrayBranch === true;
  const extras =
    publishesArray
      ? arrayEntries?.length
        ? arrayEntries.map(({ value }) => value)
        : undefined
      : objectEntries && Object.keys(objectEntries).length > 0
        ? objectEntries
        : undefined;
  if (!sameValue(node.source, value) || !sameValue(node.extras, extras)) {
    node.source = value;
    node.extras = extras;
    context.changedSource.add(node.path);
    if (node === context.target) context.sourceKinds.set(node.path, context.kind);
    else if (field.settings?.derived !== undefined)
      context.sourceKinds.set(node.path, FieldNodeWriteKind.Automatic);
  }
  if (node.behavior.strategy === 'branch')
    node.__itemCount__ = publishesArray
      ? (source?.array?.length ?? (isArray(field.value) ? field.value.length : 0))
      : 0;
  const { visible, readOnly, disabled } = field.flags;
  node.isVisible = captureFieldNodeChange(node, 'isVisible', visible);
  node.isReadOnly = captureFieldNodeChange(node, 'isReadOnly', readOnly);
  node.isDisabled = captureFieldNodeChange(node, 'isDisabled', disabled);
  const isRequired = field.isRequired === true;
  const requiredChanged = node.isRequired !== isRequired;
  if (requiredChanged) {
    node.isRequired = isRequired;
    if (node.__isDeliveryInitialized__)
      markFieldNodeEvent(node, FieldNodeEventType.UpdateControlledProperties);
  }
  if (
    requiredChanged ||
    node.__deliveryChanges__ ||
    context.changedSource.has(node.path)
  )
    context.changedNodes.add(node);
}
