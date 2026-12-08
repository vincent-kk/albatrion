import type { ProductView, ViewCall } from './fullWalkProbe';
import type { FlagEvaluation } from './readFlagFacts';

/** The last segments of an authored presentation flag's schema path. */
const FLAG_CONTROL = /\/controls\/(visible|readOnly|disabled)$/;

/**
 * The flag facts the product's Solve recorded: under decisions.md ("Flags are computed only when
 * what they read changed"; the flag facts of a Solve are equation outcomes) they are the
 * solution's outcomes whose declaration is a `visible`, `readOnly` or `disabled` expression.
 * @param call - The view call, with the solution the product's Solve handed to the view
 * @param product - The product walk's result, whose path lookup names each host's lifetime
 * @returns The flag evaluations at a live host, in outcome order
 */
export function readProductFlagEvaluations(
  call: ViewCall,
  product: ProductView,
): FlagEvaluation[] {
  return call.solution.outcomes.flatMap(({ declaration, pointer, error }) => {
    if (!FLAG_CONTROL.test(declaration)) return [];
    const instance = product.instancesByPath.get(pointer);
    if (instance === undefined) return [];
    return [{ declaration, instance, ...(error !== undefined && { error }) }];
  });
}
