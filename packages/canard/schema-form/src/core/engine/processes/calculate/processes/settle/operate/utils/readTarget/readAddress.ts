import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { findRoot } from '../../../../../structures/state/utils/selections/findRoot';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';

/** Resolve a field in the current layout. */
export function readAddress(state: State, segments: readonly (string | number)[]): number {
  let at = findRoot(state);
  for (const step of segments) {
    if (at < 0) break;
    if (state.kind[at] === ARRAY) {
      at = typeof step === 'number' ? state.items[at]?.[step] ?? -1 : -1;
      if (at >= 0) at = resolveLiveItem(state, at);
    }
    else {
      const child = state.contentMap[at][state.contentTemplate[at].childByKey[state.contentLocal[at]]?.get(String(step))?.[0] ?? -1] ?? -1;
      const live = child >= 0 ? findLiveTwin(state, child) : -1;
      at = live < 0 ? child : live;
    }
  }
  return at;
}

