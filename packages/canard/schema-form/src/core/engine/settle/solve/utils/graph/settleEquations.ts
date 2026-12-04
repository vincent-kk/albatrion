import type { ChargeIdentity, ChargeLedger } from '../../../types/budget';
import type { SolveInput } from '../../../types/solve';
import type { EquationFact } from '../../types/equationFact';
import type { EquationResult } from '../../types/equationResult';
import type { CompletedLoop } from '../../types/layoutLoops';
import type { LoopCharge } from '../../types/loopCharge';
import type { RecursiveAdmission } from '../../types/recursiveDemand';
import type { TupleEvaluation } from '../../types/tupleEvaluation';
import { reconcileCanonicalLeaves } from '../projection/recipes/reconcileCanonicalLeaves';
import { compareDeclarations } from '../selection/compareDeclarations';
import { growArrayLayout } from './growArrayLayout';
import { growRecursiveLayout } from './growRecursiveLayout';
import { settleLayout } from './settleLayout';

/**
 * Solve discovered layouts from fixed sources and invocation-local loop registers.
 * @param input - Fixed blueprint, source store and operation context
 * @param reverseIndependent - Alternative dependency-compatible component traversal
 * @returns Complete solution or last diagnostic, with charges preserved across discovery
 */
export const settleEquations = (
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
  const canonicalLeaves =
    input.canonicalBindings && reconcileCanonicalLeaves(input.canonicalBindings);
  const outcomes = new Map<string, EquationFact>();
  let previous: readonly CompletedLoop[] = [];
  for (;;) {
    const completed: CompletedLoop[] = [];
    const next = settleLayout(
      {
        input,
        expressions,
        arrayPositions,
        recursivePositions,
        decisions: new Map(),
        computed: new Map(),
        tupleEvaluations,
        canonicalLeaves,
      },
      budget,
      reverseIndependent,
      { previous, completed },
    );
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
    const growth = growArrayLayout(result.root, arrayPositions, expansions);
    if (growth.exhausted) return { ...result, arrayFailure: growth.exhausted };
    if (growth.changed) continue;
    const recursion = growRecursiveLayout(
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
