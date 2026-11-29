import type { Solve } from '../types/solve';
import { settleEquations } from './utils/graph/settleEquations';
import { collectDerivedAdvances } from './utils/view/collectDerivedAdvances';
import { collectEquationEvaluations } from './utils/view/collectEquationEvaluations';
import { collectExhaustedMembers } from './utils/view/collectExhaustedMembers';
import { collectSolvedView } from './utils/view/collectSolvedView';

/**
 * Calculate a solution from a blueprint and its current sources.
 * @param input - Immutable store, declarations and working state for one Solve
 * @returns Completed readings and the facts produced by their calculation
 */
export const solve: Solve = (input) => {
  const { root, outcomes, computed, exhausted } = settleEquations(input);
  const {
    view,
    lineageAdvances,
    nextInstance,
    instancesByPath,
    instancesBySlot,
  } = collectSolvedView(input, root);
  const evaluations = collectEquationEvaluations(
    outcomes,
    instancesByPath,
    root,
  );
  if (exhausted.length > 0) {
    return {
      kind: 'budget',
      diagnostic: view,
      evaluations,
      failure: {
        kind: 'loop',
        members: collectExhaustedMembers(exhausted, instancesByPath),
      },
    };
  }
  return {
    kind: 'solved',
    view,
    lineageAdvances,
    nextInstance,
    evaluations,
    derivedAdvance: collectDerivedAdvances(
      input,
      root,
      computed,
      instancesBySlot,
    ),
  };
};
