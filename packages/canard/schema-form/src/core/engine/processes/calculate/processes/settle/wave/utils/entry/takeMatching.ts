/**
 * Take the entries that match out of a set, which keeps the others.
 * @param entries - The set; loses what is taken.
 * @param matches - Tells whether to take an entry.
 * @returns The entries taken, in their order.
 */
export function takeMatching(
  entries: Set<number>,
  matches: (id: number) => boolean,
): number[] {
  const taken = [...entries].filter(matches);
  for (const id of taken) entries.delete(id);
  return taken;
}
