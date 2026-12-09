/**
 * Whether one rank lies strictly below another: the other is a proper prefix of it, so in preorder
 * the occurrence it ranks is a descendant.
 * @param rank - Rank that may lie below
 * @param ancestor - Rank of the possible ancestor
 * @returns Whether `rank` is longer and starts with `ancestor`
 */
export function isRankBelow(rank: readonly number[], ancestor: readonly number[]): boolean {
  if (rank.length <= ancestor.length) return false;
  for (let index = 0; index < ancestor.length; index++)
    if (rank[index] !== ancestor[index]) return false;
  return true;
}
