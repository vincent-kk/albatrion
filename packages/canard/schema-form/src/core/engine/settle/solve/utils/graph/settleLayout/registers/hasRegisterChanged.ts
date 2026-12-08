import type { DerivedResult } from '../../../../types/derivedResult';
import type { Equation } from '../../../../types/equation';
import type { ProjectionState } from '../../../../types/projectionState';

/**
 * Compare an evaluated member's register with the value it held before its component ran.
 * @param state - Layout state holding the decision and formula registers after the evaluation
 * @param member - Evaluated gate, formula or flag equation
 * @param prior - The member's register read before the component was evaluated
 * @returns Whether the register changed, so its readers re-enter the queue and its targets enter
 * the Solve's journal
 */
export function hasRegisterChanged(
  state: Pick<ProjectionState, 'decisions' | 'computed'>,
  member: Equation,
  prior: boolean | DerivedResult | undefined,
): boolean {
  const after =
    member.kind === 'derived'
      ? state.computed.get(member.rule.source.slot)
      : state.decisions.get(member.rule.key);
  return typeof prior === 'object' && typeof after === 'object'
    ? !Object.is(prior.value, after.value) ||
        prior.strategy !== after.strategy ||
        prior.isFormula !== after.isFormula ||
        prior.isInitialHold !== after.isInitialHold ||
        prior.key.declaration !== after.key.declaration
    : !Object.is(prior, after);
}
