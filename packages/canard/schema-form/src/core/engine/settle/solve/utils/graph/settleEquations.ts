import type { SolveInput } from '../../../types/solve';
import type { EquationFact } from '../../types/equationFact';
import type { EquationResult } from '../../types/equationResult';
import type { LoopCharge } from '../../types/loopCharge';
import type { RecursiveAdmission } from '../../types/recursiveDemand';
import type { TupleEvaluation } from '../../types/tupleEvaluation';
import { compareDeclarations } from '../selection/compareDeclarations';
import { growArrayLayout } from './growArrayLayout';
import { growRecursiveLayout } from './growRecursiveLayout';
import { settleLayout } from './settleLayout';
import { switchFoldSources } from './switchFoldSources';

/**
 * Solve each discovered layout from the same held sources and memory.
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
  const expansions = new Map<string, number>();
  const budget = new Map<string, LoopCharge>();
  const folds = new Map<string, string>();
  const schemaMemo = new WeakMap();
  const tupleEvaluations = new Map<string, TupleEvaluation>();
  const outcomes = new Map<string, EquationFact>();
  for (;;) {
    const next = settleLayout(
      {
        input,
        expressions,
        schemaMemo,
        arrayPositions,
        recursivePositions,
        folds,
        decisions: new Map(),
        computed: new Map(),
        tupleEvaluations,
      },
      budget,
      reverseIndependent,
    );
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
    };
    if (result.exhausted.length > 0) return result;
    const growth = growArrayLayout(result.root, arrayPositions, expansions);
    if (growth.exhausted) return { ...result, arrayFailure: growth.exhausted };
    if (growth.changed) continue;
    const switched = switchFoldSources(result.root, folds, budget);
    const foldFailure = switched.exhausted;
    if (foldFailure)
      return {
        ...result,
        foldFailure,
        exhausted: result.equations.filter(({ targets }) =>
          targets.has(foldFailure.pointer),
        ),
      };
    if (switched.changed) continue;
    const recursion = growRecursiveLayout(
      input,
      result.root,
      recursivePositions,
    );
    if (recursion.exhausted)
      return { ...result, lineageFailure: recursion.exhausted };
    if (!recursion.changed) return result;
  }
};
