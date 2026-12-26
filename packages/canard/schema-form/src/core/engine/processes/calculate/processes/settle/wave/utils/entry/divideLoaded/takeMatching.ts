/**
 * Take the entries that match out of a list, which keeps the others in their order. A list can be longer than a call
 * takes arguments, so nothing is spread into one.
 * @param list - The list; loses what is taken.
 * @param matches - Tells whether to take an entry.
 * @returns The entries taken.
 */
export function takeMatching(
  list: number[],
  matches: (id: number) => boolean,
): number[] {
  const taken: number[] = [];
  let kept = 0;
  for (const id of list)
    if (matches(id)) taken.push(id);
    else list[kept++] = id;
  list.length = kept;
  return taken;
}
