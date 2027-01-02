import type { Expression, Value } from '../types';
import type { ScopedCondition } from './compiledTemplate';
import { rebaseRead } from './rebaseRead';

/**
 * Bind each condition to its scoped reads and combine its verdicts.
 * @param conditions - Authored clauses associated with one declaration.
 * @param depth - Occurrence depth from which this expression will be read.
 * @returns A single expression observing the clauses' scoped inputs.
 */
export function conjoinConditions(
  conditions: readonly ScopedCondition[],
  depth: number,
): Expression {
  const paths: string[] = [];
  const wholeHostInputs: number[] = [];
  const predicates = bind(conditions);
  return {
    schemaPath: conditions.at(-1)?.schemaPath,
    paths,
    wholeHostInputs,
    run: (values, evaluate) => predicates.every((run) => run(values, evaluate)),
  };

  /**
   * Collect addresses and remember each clause's positions in the input tuple.
   * @param clauses - Conditions or an applicability prerequisite.
   * @returns Predicates referencing the shared input tuple.
   */
  function bind(
    clauses: readonly ScopedCondition[],
  ): ((
    inputs: Value[],
    evaluate: Parameters<Expression['run']>[1],
  ) => boolean)[] {
    return clauses.map((clause) => {
      const offset = paths.length;
      for (const path of clause.expression.paths)
        paths.push(rebaseRead(path, depth - clause.depth));
      if (clause.kind === 'if' && clause.expression.wholeHostInputs)
        wholeHostInputs.push(offset);
      const end = paths.length;
      const prerequisite = clause.appliesWhen && bind(clause.appliesWhen);
      return (values, evaluate) => {
        if (prerequisite && !prerequisite.every((run) => run(values, evaluate)))
          return false;
        const run = () => clause.expression.run(values.slice(offset, end));
        const value = evaluate
          ? evaluate(run, clause.schemaPath, depth - clause.depth, offset, end)
          : run();
        return (
          value !== undefined && Boolean(value) !== (clause.isNegated ?? false)
        );
      };
    });
  }
}
