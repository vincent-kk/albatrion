import { FieldNodeWriteKind, WriteOption } from '../../../types/value';
import type { ModelValue } from '../../types/modelData';
import type { SettlementInput } from '../../types/operation';
import type { WriteTarget } from '../../types/write';

/**
 * Normalize one caller write with its preserved option and transport origin.
 * @param target - Address or live lifetime selected at entry
 * @param value - Value to install as given: a caller's input already read once by `copyCallerInput` where it
 * entered, or a value the engine owns
 * @param option - Flags for merge, overwrite and automatic-write mode
 * @param source - Public origin for delivery
 * @returns Caller write used by the settlement applier
 */
export function callerWrite(
  target: WriteTarget,
  value: ModelValue,
  option: WriteOption,
  source:
    | FieldNodeWriteKind.CallerReplace
    | FieldNodeWriteKind.Load = FieldNodeWriteKind.CallerReplace,
): Extract<SettlementInput, { kind: 'write' }>['write'] {
  return {
    target,
    value,
    mode: option & WriteOption.Merge ? 'merge' : 'replace',
    origin: { kind: 'caller', source, option },
  };
}
