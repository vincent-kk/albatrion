import { isArray } from '@winglet/common-utils/filter';

import { mergeEffectiveSchema } from '../../../blueprint';
import { captureFieldNodeChange } from '../../../record';
import type { FieldNodeRecord } from '../../../record';
import { sameValue } from '../../../utils/compute/sameValue';
import type { SettlementContext } from '../../types/settlement';
import type { FieldReading } from '../../types/solvedState';
import type { FieldSource } from '../../types/sourceState';

/**
 * Adapt one committed field's calculated readings and installed channels to a node.
 * @param node - Public record for this field's live lifetime
 * @param field - Completed reading selected for publication
 * @param source - Installed source slot for the current binding
 * @param context - Delivery workspace receiving only published changes
 */
export function publishRecordField<Self extends FieldNodeRecord<Self>>(
  node: Self,
  field: FieldReading,
  source: FieldSource | undefined,
  context: SettlementContext<Self>,
): void {
  const active = new Set(field.selectedDeclarations);
  const ids = node.blueprintNode.declarations
    .filter(({ schemaPath }) => active.has(schemaPath))
    .map(({ id }) => id);
  const schema = mergeEffectiveSchema(node.blueprintNode, ids, {
    mode: 'runtime',
    isAtomic: node.runtime.blueprint.isAtomic,
  });
  context.selectedDeclarationIds.set(node, ids);
  context.stateDirtyNodes.add(node);
  node.__schema__ = captureFieldNodeChange(node, '__schema__', schema);
  node.isActive = captureFieldNodeChange(node, 'isActive', true);
  node.__value__ = captureFieldNodeChange(
    node,
    '__value__',
    sameValue(node.__value__, field.value) ? node.__value__ : field.value,
  );
  node.__outputValue__ = captureFieldNodeChange(
    node,
    '__outputValue__',
    sameValue(node.__outputValue__, field.localOutput)
      ? node.__outputValue__
      : field.localOutput,
  );
  const value = source?.value;
  const extras =
    node.behavior.type === 'array'
      ? source?.array?.rawExtras.map(({ value }) => value)
      : source?.object;
  if (!sameValue(node.source, value) || !sameValue(node.extras, extras)) {
    node.source = value;
    node.extras = extras;
    context.changedSource.add(node.path);
  }
  if (node.behavior.type === 'array' && node.behavior.strategy === 'branch') {
    const count =
      source?.array?.length ?? (isArray(field.value) ? field.value.length : 0);
    if (count !== node.__itemCount__) {
      context.arrayCounts.set(node, node.__itemCount__);
      node.__itemCount__ = count;
    }
  }
  if (node.__deliveryChanges__ || context.changedSource.has(node.path))
    context.changedNodes.add(node);
}
