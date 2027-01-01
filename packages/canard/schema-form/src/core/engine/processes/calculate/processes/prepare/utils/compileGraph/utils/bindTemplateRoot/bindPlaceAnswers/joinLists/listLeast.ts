import { createNameSets } from '../../../createNameSets';

/**
 * List the positions of the lists that need no more than another one does, and of those that need the same the first.
 * @param lists - Names of conditions, in each list once.
 */
export function listLeast(lists: readonly (readonly string[])[]): number[] {
  const sets = createNameSets(lists);
  const isLeast = (index: number): boolean => {
    if (sets.hasWithin(lists[index])) return false;
    sets.add(lists[index]);
    return true;
  };
  return (
    lists
      .map((_, index) => index)
      // A list inside another one is shorter, and is there before the other one is asked for.
      .sort((left, right) => lists[left].length - lists[right].length)
      .filter(isLeast)
      .sort((left, right) => left - right)
  );
}
