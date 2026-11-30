import { isArray } from '@winglet/common-utils/filter';
import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import type { ArrayOperation, FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import { readHeldWriteTarget } from './readHeldWriteTarget';
import { runRecordOperation } from './runRecordOperation';
import { readArrayLength, readFieldNodeInactiveValues } from '../../../publish';

/**
 * Apply one array action through the mounted settlement boundary.
 * @param node - Live or retained public array reference
 * @param edit - Requested membership or position change
 * @returns Current length, the removed reading, the updated reading, or nothing
 */
export function settleFieldNodeItems<Self extends FieldNodeRecord<Self>>(
  node: Self,
  edit: ArrayOperation,
): unknown {
  const returnsLength =
    edit.kind === 'push' || edit.kind === 'insert';
  if (node.behavior.type !== 'array') {
    node.behavior.arrange(node, edit);
    return;
  }
  const outcome = runRecordOperation(
    node,
    {
      kind: 'array',
      target: readHeldWriteTarget(node),
      operation: edit,
      option: WriteOption.Overwrite,
    },
    FieldNodeWriteKind.CallerReplace,
  );
  if (returnsLength) return readArrayLength(node);
  if (outcome.kind !== 'settled') return;
  if (edit.kind === 'update') return readUpdatedItem(node, edit.index);
  return outcome.arrayResult;
}

/**
 * Read one position after an update: a live item's published value, otherwise its retained source.
 * @param node - Array host after the update committed
 * @param index - Updated position as the caller supplied it
 * @returns The value now at the position, or undefined for an invalid position
 */
function readUpdatedItem<Self extends FieldNodeRecord<Self>>(
  node: Self,
  index: number,
): unknown {
  if (!isArray(node.__value__) || !Number.isInteger(index) || index < 0)
    return undefined;
  if (!node.__childrenByName__ || node.__childrenByName__[index])
    return node.__value__[index];
  const path = appendSegment(node.path, String(index));
  const retained = readFieldNodeInactiveValues(node).find(
    (entry) => entry.path === path,
  );
  return retained ? retained.value : node.__value__[index];
}
