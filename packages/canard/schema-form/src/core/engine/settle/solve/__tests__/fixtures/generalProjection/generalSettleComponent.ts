import type { Equation } from '../frozenSolve/types/equation';
import type { EquationFact } from '../../../types/equationFact';
import type { LoopCharge } from '../../../types/loopCharge';
import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionState } from '../../../types/projectionState';
import type { RegisterTable } from '../../../types/registerTable';
import { applyEquation } from '../frozenSolve/utils/graph/applyEquation';
import { chargeLoopEvaluation } from '../frozenSolve/utils/graph/chargeLoopEvaluation';
import { readEquationInputs } from '../frozenSolve/utils/graph/readEquationInputs';
import { hasOpaqueAncestor } from '../frozenSolve/utils/projection/hasOpaqueAncestor';
import { generalProjectField } from './generalProjectField';

/**
 * Run an acyclic declaration once or sweep an authored loop to stability.
 * @param state - Registers of the current layout; writes are rolled back on a partial sweep
 * @param root - Projection supplied by completed predecessor components
 * @param members - Equations in declaration order
 * @param budget - Changed-input charges, present for a loop component
 * @returns Last complete sweep, attempt facts and the exhaustion flag
 */
export const generalSettleComponent = (
  state: ProjectionState,
  root: ProjectedField,
  members: readonly Equation[],
  budget?: Map<string, LoopCharge>,
): {
  root: ProjectedField;
  facts: ReadonlyMap<string, EquationFact>;
  exhausted: boolean;
} => {
  let projected = root;
  const facts = new Map<string, EquationFact>();
  for (;;) {
    const complete = projected;
    const gates = budget && new Map(state.decisions);
    const formulas = budget && new Map(state.computed);
    let changed = false;
    for (const member of members) {
      const { key } = member.rule;
      if (
        member.targets.size > 0 &&
        [...member.targets].every((target) =>
          hasOpaqueAncestor(projected, target),
        )
      ) {
        if (member.kind === 'gate' && state.decisions.get(key) !== undefined) {
          state.decisions.delete(key);
          changed = true;
        }
        continue;
      }
      if (
        budget &&
        !chargeLoopEvaluation(
          budget,
          key,
          readEquationInputs(state, member, projected),
        )
      ) {
        if (gates) replaceRegisters(state.decisions, gates);
        if (formulas) replaceRegisters(state.computed, formulas);
        return { root: complete, facts, exhausted: true };
      }
      const evaluation = applyEquation(state, member, projected);
      if (evaluation.fact) facts.set(key, evaluation.fact);
      if (!evaluation.changed) continue;
      projected = generalProjectField(state, state.input.blueprint.root, []);
      changed = true;
    }
    if (!budget || !changed)
      return { root: projected, facts, exhausted: false };
  }
};

/**
 * Restore registers from the start of a partially attempted loop sweep.
 * @param target - Private calculation-local register map
 * @param snapshot - Registers left by the previous complete sweep
 */
function replaceRegisters<Value>(
  target: RegisterTable<Value>,
  snapshot: ReadonlyMap<string, Value>,
): void {
  target.clear();
  for (const [key, value] of snapshot) target.set(key, value);
}
