/** Identity records for immutable reconstruction plans, without a back-reference. */
const sourceTokens = new WeakMap<object, object>();

/**
 * Give equivalent observations of one sealed source plan the same token.
 * @param source - Immutable version of the selected source bindings
 * @returns An identity that cannot retain the source or its creating Solve.
 */
export function readSourceToken(source: object): object {
  const known = sourceTokens.get(source);
  if (known) return known;
  const token = {};
  sourceTokens.set(source, token);
  return token;
}
