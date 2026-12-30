import type { RankPrefix } from '../../../../types/compileUnit';

/**
 * Add the rank of a declaration of the template to the index by which its declarations are found.
 * @param index - The index; gains the steps of the rank and the declaration at its end.
 * @param rank - Where the declaration stands.
 * @param root - Its index in the template. Those of one rank stand in the order in which they are added.
 */
export function addRank(
  index: RankPrefix,
  rank: readonly number[],
  root: number,
): void {
  let at = index;
  for (const step of rank) {
    const known = at.next.get(step);
    const next: RankPrefix = known ?? { next: new Map() };
    if (!known) at.next.set(step, next);
    at = next;
  }
  (at.roots ??= []).push(root);
}
