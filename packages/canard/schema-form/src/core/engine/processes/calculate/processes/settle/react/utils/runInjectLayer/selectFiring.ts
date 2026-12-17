import type { State } from '../../../../../structures/state/types/state';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { sortIndicesByMergeOrder } from '../sortIndicesByMergeOrder';

/**
 * Selects the rules of one injectTo layer (MODEL lines 266-283): a rule on a live field fires when it was not attached
 * in x_seen or its reading differs. Every rule-touched field, firing or not, takes its reading as the new injection
 * baseline.
 * @param state - The mounted state; journals and writes `seenLive` and `seenValue`, empties `ruleTouched`.
 * @param published - The fixed-route layer's published reading lookup, for the firing field.
 * @returns The firing fields in merge order (declaration order).
 */
export function selectFiring(state: State, published: (id: number) => unknown): number[] {
  const touched = [...new Set(state.ruleTouched)];
  const firing: number[] = [];
  for (const mergeIndex of sortIndicesByMergeOrder(state, touched)) {
    const id = touched[mergeIndex];
    const value = published(id);
    if (
      state.live[id] &&
      (!state.seenLive[id] || state.injections?.loadScope.has(id) || !isDeepSame(state.seenValue[id], value))
    )
      firing.push(id);
    journalWrite(state, state.seenLive, id, state.seenLive[id]);
    journalWrite(state, state.seenValue, id, state.seenValue[id]);
    state.seenLive[id] = state.live[id];
    state.seenValue[id] = value;
  }
  state.ruleTouched.length = 0;
  state.injections?.loadScope.clear();
  return firing;
}
