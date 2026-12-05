import type {
  FieldNodeInputLifetime,
  FieldNodeRecord,
} from '../../../../record';
import type { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import type { SettlementInput } from '../../../types/operation';
import { callerWrite } from '../../../utils/writes/callerWrite';
import { copyCallerInput } from '../../../utils/writes/copyCallerInput';
import { attachRecordSettlement } from '../state/attachRecordSettlement';
import { readHeldWriteTarget } from './readHeldWriteTarget';
import { runRecordOperation } from './runRecordOperation';

/** Unwind an updater before its retired form can normalize or publish the result. */
const RETIRED_UPDATER = Symbol('retired updater');

/**
 * Apply one value or call an updater with the record's published local value.
 * @param node - Record the caller holds; the operation refuses it when its lifetime is not live
 * @param input - Caller value or updater supplied at the entry
 * @param option - Write mode and automatic-write options
 * @param kind - Original transport used by delivery
 * @param lifetime - Mounted input associated with an input-origin write
 * @returns Nothing. A result from a root retired during the updater is silently discarded.
 */
export function settleFieldNodeValue<Self extends FieldNodeRecord<Self>>(
  node: Self,
  input: unknown,
  option: WriteOption,
  kind: FieldNodeWriteKind,
  lifetime?: FieldNodeInputLifetime,
): void {
  const root = node.rootNode;
  const target = readHeldWriteTarget(node);
  const { state } = attachRecordSettlement(root);
  const path =
    'instance' in target
      ? state.baseline.fields.get(target.instance)?.path
      : undefined;
  const normalized: SettlementInput =
    typeof input === 'function'
      ? {
          kind: 'update',
          target,
          update: () => {
            const wasDisposed = root.isDisposed;
            const result: unknown = input(node.__value__);
            if (!wasDisposed && root.isDisposed) throw RETIRED_UPDATER;
            return result;
          },
          option,
        }
      : {
          kind: 'write',
          write: callerWrite(
            target,
            copyCallerInput(
              input,
              path ? state.blueprint.root : node.blueprintNode,
              path,
              path && state,
            ),
            option,
          ),
        };
  try {
    runRecordOperation(node, normalized, kind, lifetime);
  } catch (error) {
    if (error !== RETIRED_UPDATER) throw error;
  }
}
