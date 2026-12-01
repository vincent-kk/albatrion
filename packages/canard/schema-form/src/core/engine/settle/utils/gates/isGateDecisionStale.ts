import type { FieldNodeRecord } from '../../../record';
import type { SettlementContext } from '../../types/settlement';
import { evaluateGate } from './evaluateGate';
import { getGateRegistry } from './getGateRegistry';
import { readGateHostView } from './readGateHostView';
import { readGateInput } from './readGateInput';
import type { GateDecision } from './type';

/**
 * Whether deciding a logged decision now would give another result.
 * A memo proves the decision current when every remembered read equals the current read.
 * A decision without a memo (a call, a dynamic access, a
 * context read, a predicate mode without memos, a thrown evaluation) is judged by a reference
 * evaluation, which records no input, memo, relocated read, frame evidence or log entry. A
 * decision whose owner no longer binds the occurrence was replaced and is never judged stale.
 * @param decision - Logged decision with its occurrence, owner, edge and result
 * @param context - Current settlement whose projected tree is read; its gate wheel frame is
 *   detached during the reference evaluation and restored afterwards
 * @returns True when a remembered read differs (by `Object.is`) or the reference result differs
 */
export const isGateDecisionStale = <Self extends FieldNodeRecord<Self>>(
  decision: GateDecision<Self>,
  context: SettlementContext<Self>,
): boolean => {
  const { occurrence, owner } = decision;
  const memo = occurrence.memo;
  const gate = occurrence.gate;
  if (!memo) {
    if (
      !getGateRegistry(owner.runtime).holdsOccurrence(
        owner.path,
        gate,
        decision.edgeName,
        occurrence,
      )
    )
      return false;
    const frame = context.gateWheelFrame;
    context.gateWheelFrame = undefined;
    try {
      return (
        evaluateGate(gate, context, owner, decision.edgeName, true) !==
        decision.value
      );
    } finally {
      context.gateWheelFrame = frame;
    }
  }
  const inputs = occurrence.predicate.inputs;
  if (memo.values.length !== inputs.length) return true;
  const view =
    gate.kind === 'active'
      ? undefined
      : readGateHostView(context, occurrence.hostPath, owner);
  for (let index = 0; index < inputs.length; index++)
    if (
      !Object.is(
        memo.values[index],
        readGateInput(inputs[index], gate, occurrence.hostPath, view, context),
      )
    )
      return true;
  return false;
};
