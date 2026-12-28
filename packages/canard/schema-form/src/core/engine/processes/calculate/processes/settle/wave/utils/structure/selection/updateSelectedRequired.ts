import type { State } from '../../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../../structures/state/utils/address/findLiveChild';

/**
 * Mark only live children whose requiredness changed with an object's selection.
 * @param state - The state currently solving.
 * @param owner - The object occurrence, if it offers named children.
 * @param previous - Names previously required.
 * @param next - Names currently required.
 */
export function updateSelectedRequired(
  state: State,
  owner: number,
  previous: readonly string[],
  next: readonly string[],
): void {
  if (
    previous === next ||
    !state.contentTemplate[owner].childByKey[state.contentLocal[owner]]
  )
    return;
  for (const name of new Set([...previous, ...next])) {
    if (previous.includes(name) === next.includes(name)) continue;
    const child = findLiveChild(state, owner, name);
    if (child >= 0) state.readingCandidates?.add(child);
  }
}
