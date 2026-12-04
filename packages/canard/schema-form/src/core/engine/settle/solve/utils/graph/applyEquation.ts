import type { Equation } from '../../types/equation';
import type { EquationFact } from '../../types/equationFact';
import type { ProjectedField } from '../../types/projectedField';
import type { LayoutProjectionState } from '../../types/projectionState';
import { evaluateDerived } from '../derived/evaluateDerived';
import { evaluateCondition } from '../selection/evaluateCondition';
import { readsUnchangedScalar } from './applyEquation/readsUnchangedScalar';
import { sameComputation } from './applyEquation/sameComputation';

/**
 * Evaluate one equation and replace the local register it owns.
 * @param state - Current input and writable calculation-local registers
 * @param equation - Bound condition or formula whose inputs are ready
 * @param root - Publication left by prior evaluations
 * @param supplyPosition - Installation prefix for a fresh acyclic protected write, or zero for a physical repair
 * @returns Whether a register changed and this attempt's occurrence fact, when evaluated
 */
export const applyEquation = (
  state: LayoutProjectionState,
  equation: Equation,
  root: ProjectedField,
  supplyPosition = 0,
): {
  changed: boolean;
  preservesProjection?: boolean;
  fact?: EquationFact;
} => {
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
  const defersSupply =
    supplyPosition !== 0 && current === undefined &&
    readsUnchangedScalar(root, rule.pointer, result);
  if (defersSupply) state.computed.setWithSupply(rule.source.slot, result, supplyPosition);
  else state.computed.set(rule.source.slot, result);
  return {
    changed,
    preservesProjection: defersSupply || (changed &&
      current !== undefined &&
      current.strategy === result.strategy &&
      current.isFormula === result.isFormula &&
      current.isInitialHold === result.isInitialHold &&
      current.key.declaration === result.key.declaration &&
      (result.value === null || (typeof result.value !== 'object' && typeof result.value !== 'function')) &&
      Object.is(current.value, result.value)),
    fact: result.evaluation && {
      reportingDeclaration: rule.declaration,
      pointer: rule.reportPointer,
      declaration: rule.expression.schemaPath,
      error: result.evaluation.error,
      refusedValuePath: result.evaluation.refusedValuePath,
    },
  };
};
