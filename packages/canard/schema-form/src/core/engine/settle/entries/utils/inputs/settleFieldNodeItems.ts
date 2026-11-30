import type { ArrayOperation, FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import { readArrayLength } from '../../../publish';
import { readHeldWriteTarget } from './readHeldWriteTarget';
import { runRecordOperation } from './runRecordOperation';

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
  const returnsLength = edit.kind === 'push' || edit.kind === 'insert';
  const { item, prefixItems, strategy } = node.blueprintNode;
  if (
    node.behavior.type !== 'array' &&
    !(strategy === 'branch' && (item !== undefined || prefixItems !== undefined))
  ) {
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
  return outcome.arrayResult;
}
