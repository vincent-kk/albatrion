import type { FieldNodeRecord } from '../../../record';
import type { SettlementContext } from '../../types/settlement';
import { readGateHostView } from './readGateHostView';
import { readGateInput } from './readGateInput';
import type { EvaluatedGateOccurrence } from './type';

/**
 * Whether an occurrence decided from values that differ from what it would read now.
 * Only a remembered successful pure evaluation can be compared; without one the decision
 * is not reported stale, because no remembered read exists to differ.
 * @param occurrence - Registered decision whose memo holds the values it last read
 * @param owner - Live node that evaluated it, whose host view an `if` or discriminator gate reads
 * @param context - Current settlement whose projected tree is read
 * @returns True when at least one current input differs (by `Object.is`) from the remembered one
 */
export const isGateDecisionStale = <Self extends FieldNodeRecord<Self>>(
  occurrence: EvaluatedGateOccurrence,
  owner: Self,
  context: SettlementContext<Self>,
): boolean => {
  const memo = occurrence.memo;
  if (!memo) return false;
  const gate = occurrence.gate;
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
