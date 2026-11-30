import { FieldNodeWriteKind, WriteOption } from '../../../types/value';
import type { SettlementInput } from '../../types/operation';
import type { WriteTarget } from '../../types/write';
import { copyCallerInput } from './copyCallerInput';

/**
 * Normalize one caller write with its preserved option and transport origin.
 * @param target - Address or live lifetime selected at entry
 * @param value - Raw caller input to install; it is read once here into a plain copy
 * @param option - Flags for merge, overwrite and automatic-write mode
 * @param source - Public origin for delivery
 * @returns Caller write used by the settlement applier
 */
export function callerWrite(
  target: WriteTarget,
  value: unknown,
  option: WriteOption,
  source:
    | FieldNodeWriteKind.CallerReplace
    | FieldNodeWriteKind.Load = FieldNodeWriteKind.CallerReplace,
): Extract<SettlementInput, { kind: 'write' }>['write'] {
  return {
    target,
    value: copyCallerInput(value),
    mode: option & WriteOption.Merge ? 'merge' : 'replace',
    origin: { kind: 'caller', source, option },
  };
}
