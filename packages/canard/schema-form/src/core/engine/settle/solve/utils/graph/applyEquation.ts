import type { Equation } from '../../types/equation';
import type { EquationFact, EquationOccurrence } from '../../types/equationFact';
import type { ProjectedField } from '../../types/projectedField';
import type { LayoutProjectionState } from '../../types/projectionState';
import { evaluateDerived } from '../derived/evaluateDerived';
import { evaluateFlag } from '../flags/evaluateFlag';
import { type ConditionOutcome, evaluateCondition } from '../selection/evaluateCondition';
import { sameComputation } from './applyEquation/sameComputation';
import { readEquationOccurrence } from './readEquationOccurrence';
import { keepEqualResult } from '../../../../utils/trace/keepEqualResult';
import { verifyTrace } from '../../../../utils/trace/verifyTrace';

/**
 * Evaluate one equation and replace the local register it owns.
 * @param state - Current input and writable calculation-local registers
 * @param equation - Bound condition, formula or flag whose inputs are ready
 * @param root - Publication left by prior evaluations
 * @returns Whether a register changed, and this attempt's occurrence fact when evaluated, or the
 * occurrence it withdraws when the equation applies to nothing in this projection (a gate not
 * admitted, a formula not selected, a flag no live field selects)
 */
export const applyEquation = (
  state: LayoutProjectionState,
  equation: Equation,
  root: ProjectedField,
): {
  changed: boolean;
  preservesProjection?: boolean;
  fact?: EquationFact;
  withdrawn?: EquationOccurrence;
} => {
  if (equation.kind !== 'derived') {
    const { rule } = equation;
    const { decisions } = state;
    const previous = decisions.readCandidate(rule.key);
    let outcome: ConditionOutcome | undefined;
    let fact: EquationFact | undefined;
    let withdrawn: EquationOccurrence | undefined;
    const occurrence = readEquationOccurrence(equation);
    if (equation.kind === 'gate') {
      outcome = evaluateCondition(state, equation.rule, root, previous);
      fact = outcome && {
        reportingDeclaration: equation.reportingDeclaration, ...occurrence, error: outcome.error,
      };
    } else {
      const flag = evaluateFlag(state, equation, root, previous);
      outcome = flag;
      fact = flag && { reportingDeclaration: flag.declaration, ...occurrence, error: flag.error };
    }
    if (!outcome) withdrawn = occurrence;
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
    return { changed, fact, withdrawn };
  }
  const { rule } = equation;
  const result = evaluateDerived(state, rule, root);
  const current = state.computed.get(rule.source.slot);
  if (!result) {
    const changed = current?.key.declaration === rule.expression.schemaPath &&
      state.computed.delete(rule.source.slot);
    return { changed, withdrawn: readEquationOccurrence(equation) };
  }
  const changed = !sameComputation(current, result);
  const preceding = state.computed.readCandidate(rule.source.slot);
  const kept = keepEqualResult(preceding?.value, result, (held, computed) =>
    held.key === computed.key && sameComputation(held, computed) &&
    Object.is(held.value, computed.value) && held.evaluation === computed.evaluation);
  if (preceding && kept === preceding.value) state.computed.reuse(rule.source.slot, preceding, false);
  else state.computed.set(rule.source.slot, result);
  return {
    changed,
    preservesProjection: changed &&
      current !== undefined &&
      (result.value === null || (typeof result.value !== 'object' && typeof result.value !== 'function')) &&
      verifyTrace(
        [current.strategy, current.isFormula, current.isInitialHold, current.key.declaration, current.value],
        [result.strategy, result.isFormula, result.isInitialHold, result.key.declaration, result.value],
      ),
    fact: result.evaluation && {
      reportingDeclaration: rule.declaration,
      ...readEquationOccurrence(equation),
      error: result.evaluation.error,
      refusedValuePath: result.evaluation.refusedValuePath,
    },
  };
};
