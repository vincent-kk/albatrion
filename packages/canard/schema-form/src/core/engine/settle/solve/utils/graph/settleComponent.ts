import type { Equation } from '../../types/equation';
import type { EquationFact, EquationOccurrence } from '../../types/equationFact';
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
import { readEquationOccurrence } from './readEquationOccurrence';

/**
 * Run an acyclic declaration once or sweep an authored loop to stability. A changed register is
 * repaired into the projection at its targets, except a flag's: no field is projected from a flag.
 * @param state - Registers of the current layout; writes are rolled back on a partial sweep
 * @param root - Projection supplied by completed predecessor components
 * @param members - Equations in declaration order
 * @param budget - Changed-input charges, present for a loop component
 * @returns Last complete sweep, attempt facts, the occurrences withdrawn by a member that applied to
 * nothing (an attempt that selected no target, or every target inside a live terminal), and the
 * exhaustion flag
 */
export const settleComponent = (
  state: LayoutProjectionState,
  root: ProjectedField,
  members: readonly Equation[],
  budget?: Map<string, LoopCharge>,
): {
  root: ProjectedField;
  facts: ReadonlyMap<string, EquationFact>;
  withdrawn: ReadonlyMap<string, EquationOccurrence>;
  exhausted: boolean;
} => {
  let projected = root;
  const facts = new Map<string, EquationFact>();
  const withdrawn = new Map<string, EquationOccurrence>();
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
        facts.delete(key);
        withdrawn.set(key, readEquationOccurrence(member));
        if (member.kind !== 'derived') {
          if (state.decisions.get(key) !== undefined) {
            state.decisions.delete(key);
            if (member.kind === 'gate') discardProjectionRecipe(state, projected);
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
        return { root: complete, facts, withdrawn, exhausted: true };
      }
      const evaluation = applyEquation(state, member, projected);
      if (evaluation.fact) {
        facts.set(key, evaluation.fact);
        withdrawn.delete(key);
      } else if (evaluation.withdrawn) {
        facts.delete(key);
        withdrawn.set(key, evaluation.withdrawn);
      }
      if (!evaluation.changed) continue;
      changed = true;
      if (member.kind === 'flag') continue;
      const renewed = evaluation.preservesProjection
        ? renewProjectionVersion(state, projected)
        : undefined;
      projected = renewed ?? repairProjection(state, projected, {
        targets: member.targets,
        decision: member.kind === 'gate' ? key : undefined,
        ...(member.kind === 'gate' && !member.hasUnlistedProjectionTargets &&
          { hasCompleteDecisionTargets: true }),
      });
    }
    if (budget) {
      state.decisions.finishSweep(false);
      state.computed.finishSweep(false);
    }
    if (!budget || !changed)
      return { root: projected, facts, withdrawn, exhausted: false };
  }
};
