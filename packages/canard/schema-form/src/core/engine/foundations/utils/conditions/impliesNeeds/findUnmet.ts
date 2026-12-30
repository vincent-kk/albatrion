import type { Held, Needs } from '../types/needs';

/** The answers for the ways of joined conditions in one question. Several conditions can lead through one. */
type AnswersByWays = Map<readonly Needs[], ReadonlySet<string> | undefined>;

/**
 * Find what a declaration needs beside the conditions that hold.
 * @param held - The conditions that hold.
 * @param asked - What the declaration needs.
 * @param met - Keeps the answers of the question; gains new ones.
 * @returns The names of the conditions that would help, none when the declaration applies, and undefined when a condition that
 *   holds excludes it.
 */
export function findUnmet(
  held: Held,
  { fixed, joined }: Needs,
  met: AnswersByWays = new Map(),
): ReadonlySet<string> | undefined {
  const unmet = new Set<string>();
  for (const [name, polarity] of fixed) {
    const decided = held.fixed.get(name);
    if (decided === !polarity) return undefined;
    if (decided === undefined) unmet.add(name);
  }
  for (const { name, ways } of joined) {
    if (held.names.has(name)) continue;
    if (!met.has(ways)) met.set(ways, joinUnmet(ways.map((way) => findUnmet(held, way, met))));
    const missing = met.get(ways);
    if (!missing) return undefined;
    if (missing.size > 0) unmet.add(name);
    for (const each of missing) unmet.add(each);
  }
  return unmet;
}

/** Join what the ways of a condition need: nothing when one of them is met, undefined when all are excluded. */
const joinUnmet = (
  each: readonly (ReadonlySet<string> | undefined)[],
): ReadonlySet<string> | undefined => {
  const possible = each.filter((unmet) => unmet !== undefined);
  if (possible.length === 0) return undefined;
  return possible.find(({ size }) => size === 0) ??
    new Set(possible.flatMap((unmet) => [...unmet]));
};
