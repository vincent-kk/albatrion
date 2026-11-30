import type { Dictionary } from '@aileron/declare';
import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import { sameValue } from '../../../../utils/compute/sameValue';
import { runRecordOperation } from '../../../publish';
import { operation } from '../../../operation';

/**
 * Replace the form context through the same committed boundary as value writes.
 * @param root - Form record whose context is supplied to authored declarations
 * @param context - Merged context supplied by the binding
 */
export function settleFieldNodeContext<Self extends FieldNodeRecord<Self>>(
  root: Self,
  context: Readonly<Dictionary<unknown>>,
): void {
  if (sameValue(root.runtime.context, context)) return;
  runRecordOperation(
    root,
    { kind: 'context', context, option: WriteOption.Overwrite },
    FieldNodeWriteKind.Automatic,
    operation,
  );
}
