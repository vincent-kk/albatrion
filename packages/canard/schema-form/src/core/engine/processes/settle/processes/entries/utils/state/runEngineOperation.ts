import type { FieldNodeInputLifetime, FieldNodeRecord } from '../../../../../../structures/record';
import type { FieldNodeWriteKind } from '../../../../../../foundations/types/value';
import { publishOperationOutcome } from '../../../publish';
import type { OperationInput } from '../../../../structures/contract/types/formEngine';
import type { OperationOutcome } from '../../../../structures/contract/types/operationOutcome';
import type { EngineBinding } from '../../../../structures/binding/types/engineBinding';
import { readRegisteredResolvers } from './readRegisteredResolvers';

/**
 * Run one operation on a root's engine and publish its outcome. The runtime's `loadSnapshot` is left as the caller
 * configured it (the product sets it only at buildFieldNodeTree.ts:45); a record's load original is read from the
 * engine (`FormEngine.readOriginal`), not from that slot.
 * @param state - The root's binding.
 * @param target - The record the call addressed (the root for a load or a context change).
 * @param input - The operation.
 * @param kind - The call's write kind.
 * @param disableAutomaticWrites - Whether automatic writes are held off for this operation: the call's `isAutomaticOff`.
 * @param lifetime - The input lifetime of an input-origin write.
 * @returns The operation's outcome, as the engine returned it (an array verb's `verbResult` is read from it).
 */
export function runEngineOperation<Self extends FieldNodeRecord<Self>>(state: EngineBinding<Self>, target: Self, input: OperationInput, kind: FieldNodeWriteKind, disableAutomaticWrites: boolean, lifetime?: FieldNodeInputLifetime): OperationOutcome {
  const { engine } = state;
  const runtime = target.rootNode.runtime;
  const resolvers = runtime.inactiveListeners?.size ? readRegisteredResolvers(state, target.rootNode) : [];
  const outcome = engine.operate(input, { disableAutomaticWrites, unsetOnInactive: runtime.unsetOnInactive === true, resolvers });
  publishOperationOutcome(target, engine, input, outcome, state.binding, kind, lifetime);
  return outcome;
}
