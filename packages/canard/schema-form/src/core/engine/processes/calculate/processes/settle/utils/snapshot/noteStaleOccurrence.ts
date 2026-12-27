import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import type { State } from '../../../../structures/state/types/state';

/**
 * List a place where the snapshot no longer holds what the state does.
 * @param state - The state; `staleOccurrences` gains the place.
 * @param at - The occurrence or address slot written.
 * @param names - The names a write to its record can change: every one where the record is replaced, none where the write
 *   is to no record.
 */
export function noteStaleOccurrence(
  { staleOccurrences }: State,
  at: number,
  names: 'every' | readonly string[] = EMPTY_LIST,
): void {
  const former = staleOccurrences.get(at);
  if (former === undefined || former === 'ended' || names === 'every')
    staleOccurrences.set(at, names);
  else if (former !== 'every' && names.length > 0)
    staleOccurrences.set(at, former.length > 0 ? former.concat(names) : names);
}
