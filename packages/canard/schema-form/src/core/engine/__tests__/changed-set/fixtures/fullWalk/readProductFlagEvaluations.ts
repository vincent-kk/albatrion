import type { ProductView, ViewCall } from './fullWalkProbe';
import type { FlagEvaluation } from './readFlagFacts';

/** The last segments of an authored presentation flag's schema path. */
const FLAG_CONTROL = /\/controls\/(visible|readOnly|disabled)$/;

/**
 * The flag facts the product's Solve recorded: under decisions.md ("Flags are computed only when
 * what they read changed"; the flag facts of a Solve are equation outcomes) they are the
 * solution's outcomes whose declaration is a `visible`, `readOnly` or `disabled` expression. An
 * outcome whose pointer has no lifetime in the product's path lookup is left out, and only that
 * one: the frozen walk records no evaluation whose host has no lifetime in its own path lookup
 * (frozen createFlagEvaluator.ts:80), and judge W compares the two lookups at every pointer the
 * frozen walk indexed, so a lifetime one walk has and the other lacks is a difference there.
 * @param call - The view call, with the solution the product's Solve handed to the view
 * @param product - The product walk's result, whose path lookup names each host's lifetime
 * @returns The flag evaluations at a host with a lifetime, in outcome order, each failure with
 * its reporting declaration
 */
export function readProductFlagEvaluations(
  call: ViewCall,
  product: ProductView,
): FlagEvaluation[] {
  return call.solution.outcomes.flatMap(({ declaration, pointer, error, reportingDeclaration }) => {
    if (!FLAG_CONTROL.test(declaration)) return [];
    const instance = product.instancesByPath.get(pointer);
    if (instance === undefined) return [];
    return [{ declaration, instance, ...(error !== undefined && { error, reportingDeclaration }) }];
  });
}
