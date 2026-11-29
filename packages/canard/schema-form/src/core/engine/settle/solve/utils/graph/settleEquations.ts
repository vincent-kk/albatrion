import type { SolveInput } from '../../../types/solve';
import type { EquationFact } from '../../types/equationFact';
import type { EquationResult } from '../../types/equationResult';
import type { LoopCharge } from '../../types/loopCharge';
import { growArrayLayout } from './growArrayLayout';
import { settleLayout } from './settleLayout';

/**
 * Solve each discovered layout from the same held sources and memory.
 * @param input - Fixed blueprint, source store and operation context
 * @returns Complete solution or last diagnostic, with charges preserved across discovery
 */
export const settleEquations = (input: SolveInput): EquationResult => {
  const expressions = new Map(
    input.blueprint.expressions.map((expression) => [
      expression.schemaPath,
      expression,
    ]),
  );
  const arrayPositions = new Map<string, number>();
  const expansions = new Map<string, number>();
  const budget = new Map<string, LoopCharge>();
  const outcomes = new Map<string, EquationFact>();
  for (;;) {
    const next = settleLayout(
      {
        input,
        expressions,
        arrayPositions,
        decisions: new Map(),
        computed: new Map(),
      },
      budget,
    );
    for (const fact of next.outcomes)
      outcomes.set(
        JSON.stringify([fact.pointer, fact.declaration, fact.target]),
        fact,
      );
    const result = { ...next, outcomes: [...outcomes.values()] };
    if (result.exhausted.length > 0) return result;
    const growth = growArrayLayout(result.root, arrayPositions, expansions);
    if (growth.exhausted) return { ...result, arrayFailure: growth.exhausted };
    if (!growth.changed) return result;
  }
};
