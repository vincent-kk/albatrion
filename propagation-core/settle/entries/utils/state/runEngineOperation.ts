import type { FieldNodeInputLifetime, FieldNodeRecord } from '../../../../record';
import type { FieldNodeWriteKind } from '../../../../types/value';
import { publishOperationOutcome } from '../../../publish';
import type { OperationInput } from '../../../types/engineContract/formEngine';
import type { EngineBinding } from '../../types/engineBinding';
import { joinHeldMount } from './joinHeldMount';

/**
 * Run one operation on a root's engine and publish its outcome, joined with a held mount when it settles
 * (joinHeldMount.ts); a load also hands the load original to the runtime,
 * which the default-value readers walk (`getLoadValue`).
 * @param state - The root's binding.
 * @param target - The record the call addressed (the root for a load or a context change).
 * @param input - The operation.
 * @param kind - The call's write kind.
 * @param disableAutomaticWrites - Whether automatic writes are held off for an input that states no choice of its own.
 * @param lifetime - The input lifetime of an input-origin write.
 */
export function runEngineOperation<Self extends FieldNodeRecord<Self>>(state: EngineBinding<Self>, target: Self, input: OperationInput, kind: FieldNodeWriteKind, disableAutomaticWrites = false, lifetime?: FieldNodeInputLifetime): void {
  const { engine } = state;
  const runtime = target.rootNode.runtime;
  const outcome = engine.operate(input, { disableAutomaticWrites, unsetOnInactive: runtime.unsetOnInactive === true, resolvers: [] });
  if (input.kind === 'load') runtime.loadSnapshot = engine.readOriginal(engine.rootRef);
  const held = state.heldMount;
  const isJoined = held !== undefined && outcome.kind === 'settled';
  if (isJoined) state.heldMount = undefined;
  publishOperationOutcome(target, engine, input, isJoined ? joinHeldMount(held.outcome, outcome) : outcome, state.binding, kind, lifetime);
}
