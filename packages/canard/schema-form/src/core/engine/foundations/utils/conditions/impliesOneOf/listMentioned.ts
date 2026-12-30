import type { Needs } from '../types/needs';

/** One answer for each joined condition, because several others can lead through it. */
const known = new WeakMap<readonly Needs[], ReadonlySet<string>>();

/**
 * List the names of all conditions in the ways of a joined one, at any depth.
 * @param ways - The ways; asked once for one list.
 */
export function listMentioned(ways: readonly Needs[]): ReadonlySet<string> {
  const met = known.get(ways);
  if (met) return met;
  const names = new Set<string>();
  for (const { fixed, joined } of ways) {
    for (const name of fixed.keys()) names.add(name);
    for (const { name, ways: inner } of joined) {
      names.add(name);
      for (const each of listMentioned(inner)) names.add(each);
    }
  }
  known.set(ways, names);
  return names;
}
