import type { Needs } from '../types/needs';

/** One answer for each joined condition, because several others can lead through it. */
const known = new WeakMap<readonly Needs[], string>();

/**
 * Digest what the ways of a joined condition need, whatever is written first in it. Its name tells where it was met first and serves
 * no order that has to be the same for the same conditions.
 * @param ways - The ways; asked once for one list.
 * @returns Equal for equal needs. Two others share one so rarely that it may settle an order and never an answer.
 */
export function digestWays(ways: readonly Needs[]): string {
  const met = known.get(ways);
  if (met) return met;
  const each = ways.map(({ fixedAnswers, joinedNeeds }) =>
    JSON.stringify([
      [...fixedAnswers].map((one) => one.join()).sort(),
      joinedNeeds.map((one) => digestWays(one.ways)).sort(),
    ]),
  );
  const digest = shorten(each.sort().join());
  known.set(ways, digest);
  return digest;
}

/** Fold a text into 32 bits (FNV-1a), so that a condition below many others stays as short as they are. */
const shorten = (text: string): string => {
  let hash = 0x811c9dc5;
  for (let at = 0; at < text.length; at++)
    hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193);
  return (hash >>> 0).toString(36);
};
