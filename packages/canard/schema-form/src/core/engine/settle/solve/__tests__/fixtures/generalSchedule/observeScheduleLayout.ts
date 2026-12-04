import type { EquationResult } from '../../../types/equationResult';
import type { TupleEvaluation } from '../../../types/tupleEvaluation';
import type { LoopCharge } from '../../../types/loopCharge';
import { recordProjection } from '../generalProjection/recordProjection';
import { scheduleObservation } from './scheduleObservation';

/**
 * Capture registers and model-visible layout outputs before discovery changes them.
 * @param result - Last complete sweep or loop diagnostic
 * @param budget - Counts and latest charged tuples at the same boundary
 * @param decisions - Direct and overlay gate registers
 */
export function observeScheduleLayout(
  result: EquationResult,
  budget: ReadonlyMap<string, LoopCharge>,
  decisions: ReadonlyMap<string, boolean | undefined>,
  tupleEvaluations: ReadonlyMap<string, TupleEvaluation>,
): void {
    recordProjection('complete layout', result.root, scheduleObservation.mode !== 'frozen' ? result.computed : undefined);
  scheduleObservation.layouts.push({
    keys: result.equations.map(({ rule }) => rule.key),
    edges: result.edges,
    trimmed: result.trimmed,
    outcomes: result.outcomes.map(
      ({ reportingDeclaration, ...facts }) => [reportingDeclaration.id, facts],
    ),
    exhausted: result.exhausted.map(({ rule }) => rule.key),
    decisions: [...decisions],
    computed: [...result.computed],
    charges: [...budget],
    tupleEvaluations: [...tupleEvaluations],
  });
}
