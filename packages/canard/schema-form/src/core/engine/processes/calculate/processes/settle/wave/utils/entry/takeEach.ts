import type { State } from '../../../../../structures/state/types/state';

/**
 * Take the entries that match out of a set one by one, each as its turn comes. A row that has ended by then is dropped:
 * handled once more, it would end twice, and two later rows would get its number. An entry added while the others are
 * handled is given out as well.
 * @param state - The state; reads what ended.
 * @param entries - The set; loses what is taken or has ended.
 * @param matches - Tells whether to take an entry; every one by default.
 * @returns The entries, in their order.
 */
export function* takeEach(
  { work: { ended } }: State,
  entries: Set<number>,
  matches: (id: number) => boolean = () => true,
): Generator<number> {
  for (const id of entries) {
    const hasEnded = ended.has(id);
    if (!hasEnded && !matches(id)) continue;
    entries.delete(id);
    if (!hasEnded) yield id;
  }
}
