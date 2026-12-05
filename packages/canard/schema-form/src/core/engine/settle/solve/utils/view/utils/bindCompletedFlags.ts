import type { FlagEvaluator } from '../createFlagEvaluator';

/**
 * Bind completed flag values without the scope that invokes expressions.
 * @param values - Results owned by one completed Solve
 * @returns Read of the same flag value without a projection or path-query reference.
 */
export function bindCompletedFlags(
  values: ReadonlyMap<string, { readonly value: boolean | undefined }>,
): FlagEvaluator['read'] {
  return (schemaPath, host) => values.get(JSON.stringify([host, schemaPath]))?.value;
}
