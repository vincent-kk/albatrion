import type { Equation } from '../../types/equation';
import type { EquationFact } from '../../types/equationFact';
import type { LoopCharge } from '../../types/loopCharge';
import type { ProjectedField } from '../../types/projectedField';
import type { LayoutProjectionState } from '../../types/projectionState';
import { hasOpaqueAncestor } from '../projection/hasOpaqueAncestor';
import { discardProjectionRecipe } from '../projection/discardProjectionRecipe';
import { repairProjection } from '../projection/repairProjection';
import { renewProjectionVersion } from '../projection/renewProjectionVersion';
import { applyEquation } from './applyEquation';
import { chargeLoopEvaluation } from './chargeLoopEvaluation';
import { readEquationInputs } from './readEquationInputs';

/**
 * Run an acyclic declaration once or sweep an authored loop to stability.
 * @param state - Registers of the current layout; writes are rolled back on a partial sweep
 * @param root - Projection supplied by completed predecessor components
 * @param members - Equations in declaration order
 * @param budget - Changed-input charges, present for a loop component
 * @returns Last complete sweep, attempt facts and the exhaustion flag
 */
export const settleComponent = (
  state: LayoutProjectionState,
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
    if (budget) {
      state.decisions.beginSweep();
      state.computed.beginSweep();
    }
    let changed = false;
    for (const member of members) {
      const { key } = member.rule;
      if (
        member.targets.size > 0 &&
        [...member.targets].every((target) =>
          hasOpaqueAncestor(projected, target),
        )
      ) {
        if (member.kind === 'gate') {
          if (state.decisions.get(key) !== undefined) {
            state.decisions.delete(key);
            discardProjectionRecipe(state, projected);
            changed = true;
          } else state.decisions.writeCandidate(key, undefined);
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
        state.decisions.finishSweep(true);
        state.computed.finishSweep(true);
        return { root: complete, facts, exhausted: true };
      }
      const evaluation = applyEquation(state, member, projected);
      if (evaluation.fact) facts.set(key, evaluation.fact);
      if (!evaluation.changed) continue;
      const renewed = evaluation.preservesProjection
        ? renewProjectionVersion(state, projected)
        : undefined;
      projected = renewed ?? repairProjection(state, projected, {
        targets: member.targets,
        decision: member.kind === 'gate' ? key : undefined,
        ...(member.kind === 'gate' && !member.hasUnlistedProjectionTargets &&
          { hasCompleteDecisionTargets: true }),
      });
      changed = true;
    }
    if (budget) {
      state.decisions.finishSweep(false);
      state.computed.finishSweep(false);
    }
    if (!budget || !changed)
      return { root: projected, facts, exhausted: false };
  }
};
