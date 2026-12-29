import type { ExpressionInput } from '../../../../../../structures/contract/types/graphInput';
import { NEXT_ROW } from './readUnlessNext';
import type { Decision, ReadFact } from './types/rowReader';

/**
 * Create the decision of an expression that is evaluated once for one selection, however many declarations it chooses.
 * @param expression - The expression of the condition.
 * @param reads - Its arguments in call order.
 * @returns The decision; undefined when the expression throws or an argument names the row that is not there.
 */
export function decideOnce(
  expression: ExpressionInput,
  reads: readonly ReadFact[],
): Decision {
  let last: { facts: readonly unknown[]; result: boolean | undefined } | undefined;
  const evaluate = (facts: readonly unknown[]) => {
    try {
      const values = reads.map((read) => read(facts));
      return values.includes(NEXT_ROW)
        ? undefined
        : Boolean(expression.evaluate(values));
    } catch {
      return undefined;
    }
  };
  return (facts) => {
    if (last?.facts !== facts) last = { facts, result: evaluate(facts) };
    return last.result;
  };
}
