import type { FieldNodeRecord } from '../../../../record';
import type { WriteOption } from '../../../../types/value';
import { FieldNodeWriteKind } from '../../../../types/value';
import { runRecordOperation } from './runRecordOperation';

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
    { kind: 'load', scope: 'mount', value, option },
    FieldNodeWriteKind.Load,
  );
}
