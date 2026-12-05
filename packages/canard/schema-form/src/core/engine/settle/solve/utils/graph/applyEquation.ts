import type { Equation } from '../../types/equation';
import type { EquationFact } from '../../types/equationFact';
import type { ProjectedField } from '../../types/projectedField';
import type { LayoutProjectionState } from '../../types/projectionState';
import { evaluateDerived } from '../derived/evaluateDerived';
import { evaluateCondition } from '../selection/evaluateCondition';
import { sameComputation } from './applyEquation/sameComputation';

/**
 * Evaluate one equation and replace the local register it owns.
 * @param state - Current input and writable calculation-local registers
 * @param equation - Bound condition or formula whose inputs are ready
 * @param root - Publication left by prior evaluations
 * @returns Whether a register changed and this attempt's occurrence fact, when evaluated
 */
export const applyEquation = (
  state: LayoutProjectionState,
  equation: Equation,
  root: ProjectedField,
): {
  changed: boolean;
  preservesProjection?: boolean;
  fact?: EquationFact;
} => {
  if (equation.kind === 'gate') {
    const { rule } = equation;
    const { decisions } = state;
    const previous = decisions.readCandidate(rule.key);
    const outcome = evaluateCondition(state, rule, root, previous);
    const changed = decisions.get(rule.key) !== outcome?.value;
    if (changed && previous?.proof && previous.proof === outcome?.proof)
      decisions.reuse(rule.key, previous, false);
    else if (changed)
      decisions.replace(rule.key, (order) => ({
        value: outcome?.value, order, proof: outcome?.proof,
        ...(outcome?.hasFreshInputs && { hasFreshInputs: true }),
      }));
    else if (previous?.proof !== outcome?.proof)
      decisions.writeCandidate(rule.key, outcome?.proof || decisions.has(rule.key)
        ? { value: outcome?.value, order: previous?.order ?? 0, proof: outcome?.proof,
            ...(outcome?.hasFreshInputs && { hasFreshInputs: true }) }
        : undefined);
    return {
      changed,
      fact: outcome && {
        reportingDeclaration: equation.reportingDeclaration,
        pointer: rule.host,
        declaration: rule.gate.schemaPath,
        target: rule.rawTarget,
        error: outcome.error,
      },
    };
  }
  const { rule } = equation;
  const result = evaluateDerived(state, rule, root);
  const current = state.computed.get(rule.source.slot);
  if (!result) {
    const changed = current?.key.declaration === rule.expression.schemaPath &&
      state.computed.delete(rule.source.slot);
    return { changed };
  }
  const changed = !sameComputation(current, result);
  const preceding = state.computed.readCandidate(rule.source.slot);
  if (preceding?.value.key === result.key && sameComputation(preceding.value, result) &&
    Object.is(preceding.value.value, result.value) && preceding.value.evaluation === result.evaluation)
    state.computed.reuse(rule.source.slot, preceding, false);
  else state.computed.set(rule.source.slot, result);
  return {
    changed,
    preservesProjection: changed &&
      current !== undefined &&
      current.strategy === result.strategy &&
      current.isFormula === result.isFormula &&
      current.isInitialHold === result.isInitialHold &&
      current.key.declaration === result.key.declaration &&
      (result.value === null || (typeof result.value !== 'object' && typeof result.value !== 'function')) &&
      Object.is(current.value, result.value),
    fact: result.evaluation && {
      reportingDeclaration: rule.declaration,
      pointer: rule.reportPointer,
      declaration: rule.expression.schemaPath,
      error: result.evaluation.error,
      refusedValuePath: result.evaluation.refusedValuePath,
    },
  };
};
