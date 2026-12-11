import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind } from '../../../../types/value';
import { readEngineBinding } from '../state/readEngineBinding';
import { runEngineOperation } from '../state/runEngineOperation';
import { isAutomaticOff } from './isAutomaticOff';

/**
 * Reset the form to the caller's data (MODEL 409): a load of scope `formReset`.
 * @param root - The root record.
 * @param value - The load data.
 * @param option - The call's write option bits.
 */
export function settleFieldNodeFormReset<Self extends FieldNodeRecord<Self>>(root: Self, value: unknown, option: unknown): void {
  runEngineOperation(readEngineBinding(root), root, { kind: 'load', scope: 'formReset', value }, FieldNodeWriteKind.Load, isAutomaticOff(option, root));
}
