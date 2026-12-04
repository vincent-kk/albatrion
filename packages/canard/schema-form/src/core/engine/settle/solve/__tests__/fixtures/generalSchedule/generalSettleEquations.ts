import { observeScheduleLayout } from './observeScheduleLayout';
import { scheduleObservation } from './scheduleObservation';

import type { ChargeIdentity, ChargeLedger } from '../../../../types/budget';
import type { SolveInput } from '../../../../types/solve';
import type { EquationFact } from '../../../types/equationFact';
import type { EquationResult } from '../../../types/equationResult';
import type { CompletedLoop } from '../../../types/layoutLoops';
import type { LoopCharge } from '../../../types/loopCharge';
import type { RecursiveAdmission } from '../../../types/recursiveDemand';
import type { TupleEvaluation } from '../../../types/tupleEvaluation';
import { compareDeclarations } from '../frozenSolve/utils/selection/compareDeclarations';
import { generalGrowArrayLayout } from './generalGrowArrayLayout';
import { generalGrowRecursiveLayout } from './generalGrowRecursiveLayout';
import { generalSettleLayout } from './generalSettleLayout';

/**
 * Solve discovered layouts from fixed sources and invocation-local loop registers.
 * @param input - Fixed blueprint, source store and operation context
 * @param reverseIndependent - Alternative dependency-compatible component traversal
 * @returns Complete solution or last diagnostic, with charges preserved across discovery
 */
export const generalSettleEquations = (
  input: SolveInput,
  reverseIndependent: boolean,
): EquationResult => {
  const expressions = new Map(
    input.blueprint.expressions.map((expression) => [
      expression.schemaPath,
      expression,
    ]),
  );
  const arrayPositions = new Map<string, number>();
  const recursivePositions = new Map<string, RecursiveAdmission>();
  const recursiveLedger: ChargeLedger<ChargeIdentity> = {
    lineage: new Map(),
    volumes: new Map(),
    layer: input.budgetLayer ?? 0,
    readLineage: (instance) =>
      typeof instance === 'number'
        ? input.spentLineage?.get(instance)
        : undefined,
    readVolume: (origin) => input.originVolumes?.get(origin),
  };
  const expansions = new Map<string, number>();
  const budget = new Map<string, LoopCharge>();
  const tupleEvaluations = new Map<string, TupleEvaluation>();
  const outcomes = new Map<string, EquationFact>();
  let previous: readonly CompletedLoop[] = [];
  for (;;) {
    const completed: CompletedLoop[] = [];
    const state = {
      input,
      expressions,
      arrayPositions,
      recursivePositions,
      decisions: new Map<string, boolean | undefined>(),
      computed: new Map(),
      tupleEvaluations,
    };
    const next = generalSettleLayout(
      state,
      budget,
      reverseIndependent,
      { previous, completed },
    );
    observeScheduleLayout(next, budget, state.decisions, tupleEvaluations);
    previous = completed;
    for (const fact of next.outcomes)
      outcomes.set(
        JSON.stringify([fact.pointer, fact.declaration, fact.target]),
        fact,
      );
    const result = {
      ...next,
      outcomes: [...outcomes.values()].sort((left, right) =>
        compareDeclarations(
          left.reportingDeclaration,
          right.reportingDeclaration,
        ),
      ),
      demands: recursivePositions,
      budgetLayer: recursiveLedger.layer,
    };
    if (result.exhausted.length > 0) return result;
    const growth = generalGrowArrayLayout(result.root, arrayPositions, expansions);
    scheduleObservation.expansions.push([...expansions]);
    if (growth.exhausted) return { ...result, arrayFailure: growth.exhausted };
    if (growth.changed) continue;
    const recursion = generalGrowRecursiveLayout(
      input,
      result.root,
      recursivePositions,
      recursiveLedger,
    );
    if (recursion.exhausted)
      return { ...result, lineageFailure: recursion.exhausted };
    if (!recursion.changed) return result;
  }
};
