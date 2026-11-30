import type { ArrayOperation, FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import { readArrayLength } from '../../../publish';
import { attachRecordSettlement } from '../state/attachRecordSettlement';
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
  if (node.behavior.type !== 'array' && !isPublishedArrayBranch(node)) {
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

/** Read structural array admission from the current public solution. */
const isPublishedArrayBranch = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): boolean => {
  if (node.behavior.strategy !== 'branch') return false;
  const { instances, state } = attachRecordSettlement(node.rootNode);
  const instance = instances.get(node);
  return (
    instance !== undefined &&
    (state.diagnostic ?? state.baseline).fields.get(instance)?.isArrayBranch ===
      true
  );
};
