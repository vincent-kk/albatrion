import type { ExpressionInput } from '../../../../../../structures/contract/types/graphInput';
import { readOnce } from './readOnce';
import { NEXT_ROW } from './readUnlessNext';
import type { Decision, ReadFact } from './types/rowReader';

/**
 * Create the decision of an expression that is evaluated once for one selection, however many declarations it chooses.
 * @param expression - The expression of the condition.
 * @param reads - Its arguments in call order.
 * @returns The decision; null when the expression throws, and undefined when an argument names the row that is not there.
 */
export function decideOnce(
  expression: ExpressionInput,
  reads: readonly ReadFact[],
): Decision {
  return readOnce((facts) => {
    try {
      const values = reads.map((read) => read(facts));
      return values.includes(NEXT_ROW)
        ? undefined
        : Boolean(expression.evaluate(values));
    } catch {
      return null;
    }
  });
}
