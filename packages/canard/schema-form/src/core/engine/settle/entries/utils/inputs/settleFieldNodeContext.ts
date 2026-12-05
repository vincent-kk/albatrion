import type { Dictionary } from '@aileron/declare';
import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import { runRecordOperation } from './runRecordOperation';

/**
 * Replace the form context through the same committed boundary as value writes; the operation leaves an equal context without a trace.
 * @param root - Form record whose context is supplied to authored declarations
 * @param context - Merged context supplied by the binding
 */
export function settleFieldNodeContext<Self extends FieldNodeRecord<Self>>(
  root: Self,
  context: Readonly<Dictionary<unknown>>,
): void {
  runRecordOperation(
    root,
    { kind: 'context', context, option: WriteOption.Overwrite },
    FieldNodeWriteKind.Automatic,
  );
}
