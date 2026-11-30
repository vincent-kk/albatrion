import { isArray } from '@winglet/common-utils/filter';
import type { ArrayOperation, FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import { readRecordWriteTarget } from './readRecordWriteTarget';
import { runRecordOperation } from '../../../publish';
import { readArrayLength } from '../../../utils/structure/readArrayLength';
import { operation } from '../../../operation';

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
  if (node.isDetached) return returnsLength ? readArrayLength(node) : undefined;
  if (node.behavior.type !== 'array') {
    node.behavior.arrange(node, edit);
    return;
  }
  const outcome = runRecordOperation(
    node,
    {
      kind: 'array',
      target: readRecordWriteTarget(node.path),
      operation: edit,
      option: WriteOption.Overwrite,
    },
    FieldNodeWriteKind.CallerReplace,
    operation,
  );
  if (outcome.kind !== 'settled') return;
  if (returnsLength) return readArrayLength(node);
  if (edit.kind === 'update')
    return isArray(node.__value__) &&
      Number.isInteger(edit.index) &&
      edit.index >= 0
      ? node.__value__[edit.index]
      : undefined;
  return outcome.arrayResult;
}
