import type { BlueprintExpression } from '../../../../../../structures/blueprint';
import type { ExpressionInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../types/buildScope';
import { lendArguments } from './buildExpression/lendArguments';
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
  const reads = Object.freeze(readExpressionReads(expression.dependencies));
  const built: ExpressionInput = Object.freeze({
    schemaPath: expression.schemaPath,
    reads,
    evaluate: expression.mayWriteArguments
      ? lendArguments(expression.evaluate, reads)
      : expression.evaluate,
    ...(expression.equality && {
      literals: Object.freeze([...expression.equality.literals]),
    }),
    ...(expression.differsFrom && {
      differsFrom: Object.freeze([...expression.differsFrom]),
    }),
  });
  scope.expressionInputs.set(expression, built);
  return built;
}
