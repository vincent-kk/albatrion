import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import { readRecordWriteTarget } from './readRecordWriteTarget';
import { runRecordOperation } from '../../../publish';
import { operation } from '../../../operation';

/**
 * Reset a live subtree from the aligned load snapshot.
 * @param node - Scope selected by the public reset boundary
 * @param option - Automatic-write mode of this scoped load
 */
export function settleFieldNodeSubtreeReset<Self extends FieldNodeRecord<Self>>(
  node: Self,
  option: WriteOption,
): void {
  if (node.isDetached) return;
  runRecordOperation(
    node,
    { kind: 'reset', target: readRecordWriteTarget(node.path), option },
    FieldNodeWriteKind.Load,
    operation,
  );
}
