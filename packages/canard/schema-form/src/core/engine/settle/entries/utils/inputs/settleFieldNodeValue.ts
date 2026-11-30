import type { FieldNodeRecord } from '../../../../record';
import type { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import type { SettlementInput } from '../../../types/operation';
import { callerWrite } from '../../../utils/writes/callerWrite';
import { copyCallerInput } from '../../../utils/writes/copyCallerInput';
import { attachRecordSettlement } from '../state/attachRecordSettlement';
import { readHeldWriteTarget } from './readHeldWriteTarget';
import { runRecordOperation } from './runRecordOperation';

/**
 * Apply one value or updater from the public record boundary.
 * @param node - Record the caller holds; the operation refuses it when its lifetime is not live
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
  const target = readHeldWriteTarget(node);
  const { state } = attachRecordSettlement(node.rootNode);
  const path =
    'instance' in target
      ? state.baseline.fields.get(target.instance)?.path
      : undefined;
  const normalized: SettlementInput =
    typeof input === 'function'
      ? { kind: 'update', target, update: (value) => input(value), option }
      : {
          kind: 'write',
          write: callerWrite(
            target,
            copyCallerInput(
              input,
              path ? state.blueprint.root : node.blueprintNode,
              path,
            ),
            option,
          ),
        };
  runRecordOperation(node, normalized, kind);
}
