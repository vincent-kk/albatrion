import type { FieldNodeRecord } from '../../../../record';
import type { WriteOption } from '../../../../types/value';
import { FieldNodeWriteKind } from '../../../../types/value';
import { readHeldWriteTarget } from './readHeldWriteTarget';
import { runRecordOperation } from './runRecordOperation';

/**
 * Reset a live subtree from the aligned load snapshot; the operation refuses a retired scope.
 * @param node - Scope selected by the public reset boundary, addressed by its lifetime
 * @param option - Automatic-write mode of this scoped load
 */
export function settleFieldNodeSubtreeReset<Self extends FieldNodeRecord<Self>>(
  node: Self,
  option: WriteOption,
): void {
  runRecordOperation(
    node,
    { kind: 'reset', target: readHeldWriteTarget(node), option },
    FieldNodeWriteKind.Load,
  );
}
