/**
 * Take the entries that match out of a set one by one, each as its turn comes. What ends while another one is handled
 * leaves the set (`retireItem`) and is not given out any more.
 * @param entries - The set; loses what is taken.
 * @param matches - Tells whether to take an entry; every one by default.
 * @returns The entries, in their order.
 */
export function* takeEach(
  entries: Set<number>,
  matches: (id: number) => boolean = () => true,
): Generator<number> {
  for (const id of entries)
    if (matches(id)) {
      entries.delete(id);
      yield id;
    }
}
