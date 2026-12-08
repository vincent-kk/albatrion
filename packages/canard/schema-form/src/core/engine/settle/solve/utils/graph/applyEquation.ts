import type { Equation } from '../../types/equation';
import type { EquationFact, EquationOccurrence } from '../../types/equationFact';
import type { ProjectedField } from '../../types/projectedField';
import type { LayoutProjectionState } from '../../types/projectionState';
import { evaluateDerived } from '../derived/evaluateDerived';
import { evaluateFlag } from '../flags/evaluateFlag';
import { type ConditionOutcome, evaluateCondition } from '../selection/evaluateCondition';
import { sameComputation } from './applyEquation/sameComputation';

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
    if (equation.kind === 'gate') {
      outcome = evaluateCondition(state, equation.rule, root, previous);
      fact = outcome && {
        reportingDeclaration: equation.reportingDeclaration,
        pointer: rule.host,
        declaration: equation.rule.gate.schemaPath,
        target: equation.rule.rawTarget,
        error: outcome.error,
      };
      if (!outcome)
        withdrawn = { pointer: rule.host, declaration: equation.rule.gate.schemaPath, target: equation.rule.rawTarget };
    } else {
      const flag = evaluateFlag(state, equation, root, previous);
      outcome = flag;
      fact = flag && {
        reportingDeclaration: flag.declaration,
        pointer: rule.host,
        declaration: equation.rule.expression.schemaPath,
        error: flag.error,
      };
      if (!flag) withdrawn = { pointer: rule.host, declaration: equation.rule.expression.schemaPath };
    }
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
    return { changed, withdrawn: { pointer: rule.reportPointer, declaration: rule.expression.schemaPath } };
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
