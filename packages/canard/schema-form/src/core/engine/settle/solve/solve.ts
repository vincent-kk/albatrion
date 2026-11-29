import type { Solve } from '../types/solve';
import { projectField } from './utils/projection/projectField';
import { collectSolvedView } from './utils/view/collectSolvedView';

/**
 * Calculate a solution from a blueprint and its current sources.
 * @param input - Immutable store, declarations and working state for one Solve
 * @returns Completed readings and the facts produced by their calculation
 */
export const solve: Solve = (input) => {
  const root = projectField(input, input.blueprint.root, []);
  const { view, lineageAdvances, nextInstance } = collectSolvedView(
    input,
    root,
  );
  return {
    kind: 'solved',
    view,
    lineageAdvances,
    nextInstance,
    evaluations: [],
    derivedAdvance: [],
  };
};
