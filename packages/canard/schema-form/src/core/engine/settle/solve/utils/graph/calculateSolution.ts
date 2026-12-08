import type { SolveInput, SolveResult } from '../../../types/solve';
import type { SolveJournalDraft } from '../../types/projectionState';
import { createLineage } from '../../../utils/budget/createLineage';
import { LOOP_EVALUATION_LIMIT } from '../../constants/loopEvaluationLimit';
import { collectEquationEvaluations } from '../view/collectEquationEvaluations';
import { collectExhaustedMembers } from '../view/collectExhaustedMembers';
import { collectSolvedView } from '../view/collectSolvedView';
import { CheckpointReadings } from '../view/CheckpointReadings';
import { layoutDrafts } from '../view/layoutDrafts';
import { settleEquations } from './settleEquations';

/**
 * Calculate a solution from a blueprint and its current sources.
 * @param requested - Immutable store, declarations and working state for one Solve
 * @param reverseIndependent - Use the reverse dependency-compatible independent order
 * @returns Completed readings and the facts produced by their calculation
 */
export const calculateSolution = (
  requested: SolveInput,
  reverseIndependent: boolean,
): SolveResult => {
  const input = requested.stepLineage
    ? requested
    : {
        ...requested,
        stepLineage: createLineage(
          requested.provenance.map(({ inheritedCounts }) => inheritedCounts),
        ),
      };
  const journal: SolveJournalDraft = {
    computed: new Set(),
    registerTargets: new Set(),
    entered: new Set(),
    departed: new Set(),
    moved: new Set(),
  };
  const solution = settleEquations(input, reverseIndependent, journal);
  const { root, outcomes, exhausted, arrayFailure, lineageFailure } =
    solution;
  const {
    view,
    lineageAdvances,
    nextInstance,
    instancesByPath,
    instancesBySlot,
    flagEvaluations,
    derivedAdvance,
  } = collectSolvedView(input, solution);
  const evaluations = [
    ...collectEquationEvaluations(outcomes, instancesByPath, root),
    ...flagEvaluations,
  ];
  if (lineageFailure) {
    return {
      kind: 'budget',
      diagnostic: view,
      evaluations,
      failure: {
        kind: 'lineage',
        members: lineageFailure.map(
          ({ path, ownerSlot, declaration, origin }) => ({
            instance: instancesBySlot.get(ownerSlot) ?? input.nextInstance,
            declaration,
            schemaPath: declaration,
            materializedPath: path,
            ...(origin !== undefined && { origin }),
          }),
        ),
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
  if (exhausted.length > 0) {
    const members = collectExhaustedMembers(exhausted, instancesByPath);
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
  if (view.fields instanceof CheckpointReadings)
    layoutDrafts.get(solution)?.selectReadings?.(view.fields);
  return {
    kind: 'solved',
    view,
    lineageAdvances,
    nextInstance,
    budgetLayer: solution.budgetLayer ?? input.budgetLayer ?? 0,
    evaluations,
    derivedAdvance,
    journal,
  };
};
