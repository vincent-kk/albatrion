import type { FlagFacts } from './readFlagFacts';

/** Each entry of a fact list as JSON, failures with their error. */
const readKeys = (facts: FlagFacts, hasFailed: boolean) =>
  facts.entries
    .filter(({ error }) => (error !== undefined) === hasFailed)
    .map((entry) => JSON.stringify(hasFailed ? [entry.occurrence, entry.error] : entry.occurrence));

/**
 * Compare the product's flag facts with the frozen walk's, which evaluates every flag at every
 * live field. Under decisions.md ("Flags are computed only when what they read changed"; a flag
 * behind an exhausted loop is blocked, D137): in a completed Solve the failures are equal as sets,
 * since a flag that threw is evaluated again; in a failed Solve the product's failures are a
 * subset, since a blocked flag reports nothing; in every Solve the product's successes are a
 * subset, since a flag whose reads did not change is not called.
 * @param product - Facts of the product's Solve
 * @param frozen - Facts of the frozen walk on the same solution
 * @returns One line per violated relation, empty when both hold
 */
export function compareFlagFacts(product: FlagFacts, frozen: FlagFacts): string[] {
  const differences: string[] = [];
  const frozenFailures = new Set(readKeys(frozen, true));
  const productFailures = readKeys(product, true);
  const missing = productFailures.filter((key) => !frozenFailures.has(key));
  const unreported = product.isComplete
    ? [...frozenFailures].filter((key) => !productFailures.includes(key))
    : [];
  if (missing.length || unreported.length)
    differences.push(`flagFacts failures ${JSON.stringify(missing)} not frozen, ${JSON.stringify(unreported)} not reported`);
  const frozenSuccesses = new Set(readKeys(frozen, false));
  const extra = readKeys(product, false).filter((key) => !frozenSuccesses.has(key));
  if (extra.length) differences.push(`flagFacts successes ${JSON.stringify(extra)} not frozen`);
  return differences;
}
