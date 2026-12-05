// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { Equation } from '../../../../../types/equation';
import type { EquationFact } from '../../../../../types/equationFact';
import type { ProjectedField } from '../../../../../types/projectedField';
import type { ProjectionState } from '../../../../../types/projectionState';
import { projectionObservation } from '../../../generalProjection/projectionObservation';
import { scheduleObservation } from '../../../generalSchedule/scheduleObservation';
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
const apply = (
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

/** Capture evaluator observations at the frozen computation's own boundary. */
export const applyEquation: typeof apply = (state, equation, root) => {
  projectionObservation.read?.(equation.rule.key, root);
  const result = apply(state, equation, root);
  if ((scheduleObservation.mode === 'frozen' || scheduleObservation.mode === 'oracle') && result.fact)
    scheduleObservation.attempts.push([equation.rule.key, result.fact]);
  return result;
};
