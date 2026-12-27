/**
 * Take every entry out of a set.
 * @param entries - The set; left empty.
 * @returns The entries, in their order.
 */
export function takeAll(entries: Set<number>): number[] {
  const taken = [...entries];
  entries.clear();
  return taken;
}
