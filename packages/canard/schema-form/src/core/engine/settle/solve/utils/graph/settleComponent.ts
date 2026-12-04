import type { Equation } from '../../types/equation';
import type { EquationFact } from '../../types/equationFact';
import type { LoopCharge } from '../../types/loopCharge';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import type { RegisterTable } from '../../types/registerTable';
import { hasOpaqueAncestor } from '../projection/hasOpaqueAncestor';
import { discardProjectionRecipe } from '../projection/discardProjectionRecipe';
import { repairProjection } from '../projection/repairProjection';
import { applyEquation } from './applyEquation';
import { chargeLoopEvaluation } from './chargeLoopEvaluation';
import { readEquationInputs } from './readEquationInputs';
import { LayoutRegisters } from './settleLayout/registers/LayoutRegisters';

/**
 * Run an acyclic declaration once or sweep an authored loop to stability.
 * @param state - Registers of the current layout; writes are rolled back on a partial sweep
 * @param root - Projection supplied by completed predecessor components
 * @param members - Equations in declaration order
 * @param budget - Changed-input charges, present for a loop component
 * @returns Last complete sweep, attempt facts and the exhaustion flag
 */
export const settleComponent = (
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
    const rollbackGates = budget && openSweep(state.decisions);
    const rollbackFormulas = budget && openSweep(state.computed);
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
          discardProjectionRecipe(state, projected);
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
        if (rollbackGates) rollbackGates(true);
        if (rollbackFormulas) rollbackFormulas(true);
        return { root: complete, facts, exhausted: true };
      }
      const evaluation = applyEquation(state, member, projected);
      if (evaluation.fact) facts.set(key, evaluation.fact);
      if (!evaluation.changed) continue;
      projected = repairProjection(state, projected, {
        targets: member.targets,
        decision: member.kind === 'gate' ? key : undefined,
      });
      changed = true;
    }
    if (rollbackGates) rollbackGates(false);
    if (rollbackFormulas) rollbackFormulas(false);
    if (!budget || !changed)
      return { root: projected, facts, exhausted: false };
  }
};

/**
 * Restore registers from the start of a partially attempted loop sweep.
 * @param target - Private calculation-local register map
 * @param snapshot - Registers left by the previous complete sweep
 */
function openSweep<Value>(registers: RegisterTable<Value>) {
  if (registers instanceof LayoutRegisters) {
    registers.beginSweep();
    return (rollback: boolean) => registers.finishSweep(rollback);
  }
  const snapshot = new Map(registers);
  return (rollback: boolean) => {
    if (!rollback) return;
    registers.clear();
    for (const [key, value] of snapshot) registers.set(key, value);
  };
}
