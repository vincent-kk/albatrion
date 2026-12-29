import type { ExpressionInput } from '../../../../../../structures/contract/types/graphInput';
import type { Decision, ReadFact } from './types/rowReader';

/**
 * Create the decision of an expression that is evaluated once for one selection, however many declarations it chooses.
 * @param expression - The expression of the condition.
 * @param reads - Its arguments in call order.
 * @returns The decision; undefined when the expression throws.
 */
export function decideOnce(
  expression: ExpressionInput,
  reads: readonly ReadFact[],
): Decision {
  let last: { facts: readonly unknown[]; result: boolean | undefined } | undefined;
  const evaluate = (facts: readonly unknown[]) => {
    try {
      return Boolean(expression.evaluate(reads.map((read) => read(facts))));
    } catch {
      return undefined;
    }
  };
  return (facts) => {
    if (last?.facts !== facts) last = { facts, result: evaluate(facts) };
    return last.result;
  };
}
