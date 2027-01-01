import type { Standing } from '../../../../../../../../foundations/utils/ranks/standing';
import type { RankPrefix } from '../../../../types/compileUnit';
import { addRank } from '../standings/addRank';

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
    if (!repeated.has(index)) addRank(start, rank, index);
  });
  return start;
}
