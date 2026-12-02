import { sameModelValue } from '../../../utils/readings/sameModelValue';
import type { DerivedResult } from '../../types/derivedResult';
import type { Equation } from '../../types/equation';
import type { EquationFact } from '../../types/equationFact';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { evaluateDerived } from '../derived/evaluateDerived';
import { evaluateCondition } from '../selection/evaluateCondition';

/**
 * Evaluate one equation and replace the local register it owns.
 * @param state - Current input and writable calculation-local registers
 * @param equation - Bound condition or formula whose inputs are ready
 * @param root - Publication left by prior evaluations
 * @returns Whether a register changed and this attempt's occurrence fact, when evaluated
 */
export const applyEquation = (
  state: ProjectionState,
  equation: Equation,
  root: ProjectedField,
): { changed: boolean; fact?: EquationFact } => {
  if (equation.kind === 'gate') {
    const { rule } = equation;
    const outcome = evaluateCondition(state, rule, root);
    const changed = state.decisions.get(rule.key) !== outcome?.value;
    if (changed) state.decisions.set(rule.key, outcome?.value);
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
  if (!result) return { changed: false };
  const current = state.computed.get(rule.source.slot);
  const changed = !sameComputation(current, result);
  state.computed.set(rule.source.slot, result);
  return {
    changed,
    fact: result.evaluation && {
      reportingDeclaration: rule.declaration,
      pointer: rule.reportPointer,
      declaration: rule.expression.schemaPath,
      error: result.evaluation.error,
      refusedValuePath: result.evaluation.refusedValuePath,
    },
  };
};

/**
 * Check register convergence separately from the diagnostic cause object.
 * @param previous - Previously selected formula result, if evaluated
 * @param result - Most recent evaluation or held reading
 * @returns Whether the register supplies the same key, source and error status
 */
function sameComputation(
  previous: DerivedResult | undefined,
  result: DerivedResult,
): boolean {
  return (
    previous !== undefined &&
    previous.strategy === result.strategy &&
    previous.isFormula === result.isFormula &&
    previous.isInitialHold === result.isInitialHold &&
    Boolean(previous.evaluation?.error) === Boolean(result.evaluation?.error) &&
    sameModelValue(previous.key, result.key) &&
    sameModelValue(previous.value, result.value)
  );
}
