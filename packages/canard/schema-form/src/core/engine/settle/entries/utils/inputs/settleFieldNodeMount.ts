import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import { prepareMountInput } from '../../../loadFieldNodeAtMount';
import { runRecordOperation } from '../../../publish';
import { operation } from '../../../operation';

/**
 * Load one freshly mounted form through the operation and its load plan.
 * @param root - Public root receiving initial input
 * @param value - Raw load snapshot provided by the caller
 * @param option - Automatic-write mode of this load
 */
export function settleFieldNodeMount<Self extends FieldNodeRecord<Self>>(
  root: Self,
  value: unknown,
  option: WriteOption,
): void {
  root.runtime.diagnostics = { status: 'stable' };
  runRecordOperation(
    root,
    prepareMountInput(value, option),
    FieldNodeWriteKind.Load,
    operation,
  );
}
