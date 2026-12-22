import type { FieldNodeInputLifetime, FieldNodeRecord } from '../../../../../../structures/record';
import type { FieldNodeWriteKind } from '../../../../../../foundations/types/value';
import { reflectOutcome } from '../../../reflect';
import type { OperationInput } from '../../../../structures/contract/types/calculator';
import type { OperationOutcome } from '../../../../structures/contract/types/operationOutcome';
import type { EngineBinding } from '../../../../structures/binding/types/engineBinding';

/**
 * Run one operation on a root's engine and publish its outcome. The runtime's `loadSnapshot` is left as the caller
 * configured it (the product sets it only at buildFieldNodeTree.ts:45); a record's load original is read from the
 * engine (`Calculator.readOriginal`), not from that slot.
 * @param state - The root's binding.
 * @param target - The record the call addressed (the root for a load or a context change).
 * @param input - The operation.
 * @param kind - The call's write kind.
 * @param lifetime - The input lifetime of an input-origin write.
 * @returns The operation's outcome, as the engine returned it (an array verb's `verbResult` is read from it).
 */
export function runEngineOperation<Self extends FieldNodeRecord<Self>>(state: EngineBinding<Self>, target: Self, input: OperationInput, kind: FieldNodeWriteKind, lifetime?: FieldNodeInputLifetime): OperationOutcome {
  const { engine } = state;
  const outcome = engine.operate(input);
  reflectOutcome(target, engine, input, outcome, state.binding, kind, lifetime);
  return outcome;
}
