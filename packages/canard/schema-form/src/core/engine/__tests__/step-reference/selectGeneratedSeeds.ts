import { createSeedSampler } from '../fixtures/createSeedSampler';

/**
 * Select representative seeds from every input class within one test range.
 * @param start - First generator seed, inclusive.
 * @param end - Last generator seed, exclusive.
 * @param classify - Input classes covered by the given generator seed.
 * @returns Seeds in their original order, with every class represented.
 */
export function selectGeneratedSeeds(
  start: number,
  end: number,
  classify: (seed: number) => readonly string[],
): number[] {
  const entries = Array.from({ length: end - start }, (_, index) => {
    const seed = start + index;
    return { seed, classes: ['generated form', ...classify(seed)] };
  });
  const classes = [...new Set(entries.flatMap((entry) => entry.classes))];
  const sampler = createSeedSampler(entries.length, classes, 1);
  return entries.flatMap((entry, index) => {
    if (!sampler.has(index + 1)) return [];
    const accepted = entry.classes.map(sampler.accept);
    return accepted.some(Boolean) ? [entry.seed] : [];
  });
}
