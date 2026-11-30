import type { FieldNodeRecord } from '../../../../record';
import type { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import type { SettlementInput } from '../../../types/operation';
import { callerWrite } from '../../../utils/writes/callerWrite';
import { readRecordWriteTarget } from './readRecordWriteTarget';
import { runRecordOperation } from './runRecordOperation';

/**
 * Apply one value or updater from the public record boundary.
 * @param node - Live node on the mounted form
 * @param input - Caller value or updater supplied at the entry
 * @param option - Write mode and automatic-write options
 * @param kind - Original transport used by delivery
 */
export function settleFieldNodeValue<Self extends FieldNodeRecord<Self>>(
  node: Self,
  input: unknown,
  option: WriteOption,
  kind: FieldNodeWriteKind,
): void {
  const target = readRecordWriteTarget(node.path);
  const normalized: SettlementInput =
    typeof input === 'function'
      ? { kind: 'update', target, update: (value) => input(value), option }
      : { kind: 'write', write: callerWrite(target, input, option) };
  runRecordOperation(node, normalized, kind);
}
