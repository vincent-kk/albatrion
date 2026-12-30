import type { Standing } from '../../../../../../../../foundations/utils/ranks/standing';
import type { RankPrefix } from '../../../../types/compileUnit';

/**
 * Index the ranks of the root declarations of a template step by step, so that a rank below finds its root in one descent.
 * A template asks this for every way to every field in it.
 * @param standings - Where the root declarations stand, by their index.
 * @param repeated - The indexes at which a declaration is noted once more (`CompileUnit.givingRoots`); they are left out.
 * @returns The empty prefix, from which every rank descends.
 */
export function indexRanks(
  standings: readonly Standing[],
  repeated: ReadonlySet<number>,
): RankPrefix {
  const start: RankPrefix = { next: new Map() };
  standings.forEach(({ rank }, index) => {
    if (repeated.has(index)) return;
    let at = start;
    for (const step of rank) {
      const known = at.next.get(step);
      const next: RankPrefix = known ?? { next: new Map() };
      if (!known) at.next.set(step, next);
      at = next;
    }
    (at.roots ??= []).push(index);
  });
  return start;
}
