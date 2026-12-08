import type { FlagFacts } from './readFlagFacts';

/** Each entry of a fact list as JSON, sorted; a failure with its error and reporting declaration. */
const readKeys = (facts: FlagFacts, hasFailed: boolean) =>
  facts.entries
    .filter(({ error }) => (error !== undefined) === hasFailed)
    .map((entry) =>
      JSON.stringify(
        hasFailed ? [entry.occurrence, entry.error, entry.reportingDeclaration] : entry.occurrence,
      ),
    )
    .sort();

/** The keys of `left` that `right` does not match, each match used once. */
const subtractKeys = (left: readonly string[], right: readonly string[]) => {
  const remaining = [...right];
  return left.filter((key) => {
    const index = remaining.indexOf(key);
    if (index < 0) return true;
    remaining.splice(index, 1);
    return false;
  });
};

/**
 * Compare the product's flag facts with the frozen walk's, which evaluates every flag at every
 * live field. Judge W is blind only to what the decisions release: the order of the facts (D138);
 * a success the product did not report because nothing the flag reads changed (decisions.md
 * "Flags are computed only when what they read changed"); in a Solve that ends in a budget error,
 * the facts of a blocked flag (D137). So: the failures, each with its error and reporting
 * declaration, are equal as sorted lists in a completed Solve and a sub-list in a failed one; the
 * successes are a subset and name no occurrence twice; in a completed Solve, every occurrence the
 * product reported failed in the preceding Solve and the frozen walk still evaluates is among the
 * product's facts, since a flag that threw is evaluated again.
 * @param product - Facts of the product's Solve
 * @param frozen - Facts of the frozen walk on the same solution
 * @returns One line per violated relation, empty when all hold
 */
export function compareFlagFacts(product: FlagFacts, frozen: FlagFacts): string[] {
  const differences: string[] = [];
  const frozenFailures = readKeys(frozen, true);
  const productFailures = readKeys(product, true);
  const missing = subtractKeys(productFailures, frozenFailures);
  const unreported = product.isComplete ? subtractKeys(frozenFailures, productFailures) : [];
  if (missing.length || unreported.length)
    differences.push(`flagFacts failures ${JSON.stringify(missing)} not frozen, ${JSON.stringify(unreported)} not reported`);
  const productSuccesses = readKeys(product, false);
  const frozenSuccesses = readKeys(frozen, false);
  const extra = productSuccesses.filter((key) => !frozenSuccesses.includes(key));
  if (extra.length) differences.push(`flagFacts successes ${JSON.stringify(extra)} not frozen`);
  const repeated = productSuccesses.filter((key, index) => productSuccesses[index - 1] === key);
  if (repeated.length) differences.push(`flagFacts successes ${JSON.stringify(repeated)} repeated`);
  if (!product.isComplete) return differences;
  const isReported = (occurrence: string) =>
    product.entries.some((entry) => entry.occurrence === occurrence);
  const unretried = product.retried.filter(
    (occurrence) =>
      !isReported(occurrence) && frozen.entries.some((entry) => entry.occurrence === occurrence),
  );
  if (unretried.length)
    differences.push(`flagFacts failures of the preceding Solve ${JSON.stringify(unretried)} not evaluated again`);
  return differences;
}
