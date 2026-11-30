import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import { runRecordOperation } from '../../../publish';
import { operation } from '../../../operation';

/**
 * Reset the form from a replacement load snapshot.
 * @param root - Mounted form receiving a new load baseline
 * @param value - Replacement input before interpretation
 * @param option - Automatic-write mode of this load
 */
export function settleFieldNodeFormReset<Self extends FieldNodeRecord<Self>>(
  root: Self,
  value: unknown,
  option: WriteOption,
): void {
  root.runtime.diagnostics = { status: 'stable' };
  runRecordOperation(
    root,
    { kind: 'load', scope: 'formReset', value, option },
    FieldNodeWriteKind.Load,
    operation,
  );
}
