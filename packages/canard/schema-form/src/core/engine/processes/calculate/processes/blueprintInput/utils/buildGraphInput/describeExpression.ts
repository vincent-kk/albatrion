import type { BlueprintExpression } from '../../../../../../structures/blueprint';
import type { ExpressionInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../types/buildScope';
import { readExpressionReads } from './readExpressionReads';

/**
 * Describe one compiled expression; every contribution and gate that uses it shares the result.
 * @param scope - The build's caches
 * @param expression - A compiled expression of the blueprint
 * @returns The frozen expression input
 */
export function describeExpression(
  scope: BuildScope,
  expression: BlueprintExpression,
): ExpressionInput {
  const held = scope.expressionInputs.get(expression);
  if (held) return held;
  const described: ExpressionInput = Object.freeze({
    schemaPath: expression.schemaPath,
    reads: Object.freeze(readExpressionReads(expression.dependencies)),
    evaluate: (values: readonly unknown[]) => expression.evaluate([...values]),
    exhaustive: expression.hasCompleteReads === true,
    ...(expression.equality && {
      literals: Object.freeze([...expression.equality.literals]),
    }),
  });
  scope.expressionInputs.set(expression, described);
  return described;
}
