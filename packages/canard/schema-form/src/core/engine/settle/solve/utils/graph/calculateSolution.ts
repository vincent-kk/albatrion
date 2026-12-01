import type { SolveInput, SolveResult } from '../../../types/solve';
import { LOOP_EVALUATION_LIMIT } from '../../constants/loopEvaluationLimit';
import { collectDerivedAdvances } from '../view/collectDerivedAdvances';
import { collectEquationEvaluations } from '../view/collectEquationEvaluations';
import { collectExhaustedMembers } from '../view/collectExhaustedMembers';
import { collectSolvedView } from '../view/collectSolvedView';
import { settleEquations } from './settleEquations';

/**
 * Calculate a solution from a blueprint and its current sources.
 * @param input - Immutable store, declarations and working state for one Solve
 * @param reverseIndependent - Use the reverse dependency-compatible independent order
 * @returns Completed readings and the facts produced by their calculation
 */
export const calculateSolution = (
  input: SolveInput,
  reverseIndependent: boolean,
): SolveResult => {
  const solution = settleEquations(input, reverseIndependent);
  const {
    root,
    outcomes,
    computed,
    exhausted,
    arrayFailure,
    lineageFailure,
    foldFailure,
  } = solution;
  const {
    view,
    lineageAdvances,
    nextInstance,
    instancesByPath,
    instancesBySlot,
    flagEvaluations,
  } = collectSolvedView(input, solution);
  const evaluations = [
    ...collectEquationEvaluations(outcomes, instancesByPath, root),
    ...flagEvaluations,
  ];
  if (lineageFailure) {
    const { path, ownerSlot, declaration } = lineageFailure;
    return {
      kind: 'budget',
      diagnostic: view,
      evaluations,
      failure: {
        kind: 'lineage',
        members: [
          {
            instance: instancesBySlot.get(ownerSlot) ?? input.nextInstance,
            declaration,
            schemaPath: declaration,
            materializedPath: path,
          },
        ],
      },
    };
  }
  if (arrayFailure) {
    const origin = arrayFailure.array?.origin;
    const schemaPath = origin?.declaration ?? arrayFailure.schemaPath;
    return {
      kind: 'budget',
      diagnostic: view,
      evaluations,
      failure: {
        kind: 'arrayExpansion',
        path: arrayFailure.source.path,
        formula: {
          instance:
            instancesByPath.get(origin?.pointer ?? arrayFailure.pointer) ??
            input.nextInstance,
          declaration: schemaPath,
          schemaPath,
        },
      },
    };
  }
  if (exhausted.length > 0 || foldFailure) {
    const members = [...collectExhaustedMembers(exhausted, instancesByPath)];
    if (members.length === 0 && foldFailure)
      members.push({
        instance:
          instancesByPath.get(foldFailure.pointer) ?? input.nextInstance,
        declaration: foldFailure.schemaPath,
        schemaPath: foldFailure.schemaPath,
        dataPath: foldFailure.pointer,
      });
    return {
      kind: 'budget',
      diagnostic: view,
      evaluations,
      failure: {
        kind: 'loop',
        iterations: LOOP_EVALUATION_LIMIT,
        members,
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
