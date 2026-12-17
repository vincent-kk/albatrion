import type { BlueprintExpression } from '../../../../../../structures/blueprint';
import type { ExpressionInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../types/buildScope';
import { readExpressionReads } from './readExpressionReads';

/**
 * Build one compiled expression; every contribution and gate that uses it shares the result.
 * @param scope - The build's caches
 * @param expression - A compiled expression of the blueprint
 * @returns The frozen expression input
 */
export function buildExpression(
  scope: BuildScope,
  expression: BlueprintExpression,
): ExpressionInput {
  const held = scope.expressionInputs.get(expression);
  if (held) return held;
  const built: ExpressionInput = Object.freeze({
    schemaPath: expression.schemaPath,
    reads: Object.freeze(readExpressionReads(expression.dependencies)),
    evaluate: (values: readonly unknown[]) => expression.evaluate([...values]),
    exhaustive: expression.hasCompleteReads === true,
    ...(expression.equality && {
      literals: Object.freeze([...expression.equality.literals]),
    }),
  });
  scope.expressionInputs.set(expression, built);
  return built;
}
