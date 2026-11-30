import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import type { SettlementInput } from '../../../types/operation';
import { assertVirtualWriteShape } from '../../../utils/input/assertVirtualWriteShape';
import { callerWrite } from '../../../utils/writes/callerWrite';
import { readRecordWriteTarget } from './readRecordWriteTarget';
import { runRecordOperation } from '../../../publish';
import { operation } from '../../../operation';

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
  const validate = (value: unknown) => {
    if (node.behavior.type === 'virtual') assertVirtualWriteShape(node, value);
    return value;
  };
  const normalized: SettlementInput =
    typeof input === 'function'
      ? {
          kind: 'update',
          target,
          update: (value) => validate(input(value)),
          option,
        }
      : {
          kind: 'write',
          write: callerWrite(target, validate(input), option),
        };
  runRecordOperation(node, normalized, kind, operation);
}
