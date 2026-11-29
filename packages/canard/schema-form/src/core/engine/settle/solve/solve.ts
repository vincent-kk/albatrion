import type { Solve } from '../types/solve';
import { settleConditions } from './utils/graph/settleConditions';
import { collectConditionEvaluations } from './utils/view/collectConditionEvaluations';
import { collectSolvedView } from './utils/view/collectSolvedView';

/**
 * Calculate a solution from a blueprint and its current sources.
 * @param input - Immutable store, declarations and working state for one Solve
 * @returns Completed readings and the facts produced by their calculation
 */
export const solve: Solve = (input) => {
  const { root, outcomes, exhausted } = settleConditions(input);
  const { view, lineageAdvances, nextInstance, instancesByPath } =
    collectSolvedView(input, root);
  const evaluations = collectConditionEvaluations(outcomes, instancesByPath);
  if (exhausted.length > 0) {
    return {
      kind: 'budget',
      diagnostic: view,
      evaluations,
      failure: {
        kind: 'loop',
        members: exhausted.flatMap(({ host, gate }) => {
          const instance = instancesByPath.get(host);
          return instance === undefined
            ? []
            : [
                {
                  instance,
                  declaration: gate.schemaPath,
                  schemaPath: gate.schemaPath,
                },
              ];
        }),
      },
    };
  }
  return {
    kind: 'solved',
    view,
    lineageAdvances,
    nextInstance,
    evaluations,
    derivedAdvance: [],
  };
};
