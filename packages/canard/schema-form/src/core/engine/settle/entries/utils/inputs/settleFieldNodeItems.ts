import { rejectArrayOperation } from '../../../../behaviors';
import type { ArrayOperation, FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import { readArrayLength } from '../../../publish';
import { attachRecordSettlement } from '../state/attachRecordSettlement';
import { readRecordWriteTarget } from './readRecordWriteTarget';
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
  const record = attachRecordSettlement(node.rootNode);
  const instance = record.instances.get(node);
  const published = record.state.diagnostic ?? record.state.baseline;
  const field =
    instance === undefined ? undefined : published.fields.get(instance);
  if (
    field
      ? !field.canEditArray
      : instance === undefined && node.behavior.type !== 'array'
  )
    return rejectArrayOperation(node, edit);
  const outcome = runRecordOperation(
    node,
    {
      kind: 'array',
      target:
        instance === undefined
          ? readRecordWriteTarget(node.path)
          : { instance },
      operation: edit,
      option: WriteOption.Overwrite,
    },
    FieldNodeWriteKind.CallerReplace,
  );
  if (returnsLength) return readArrayLength(node);
  if (outcome.kind !== 'settled') return;
  return outcome.arrayResult;
}
