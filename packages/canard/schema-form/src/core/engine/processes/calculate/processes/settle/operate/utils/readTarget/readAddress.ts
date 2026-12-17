import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';

/** Resolve a field in the current layout, including a declared prefix place. */
export function readAddress(state: State, segments: readonly (string | number)[]): number {
  let at = 0;
  for (const step of segments) {
    if (at < 0) break;
    if (state.kind[at] === ARRAY) {
      at = typeof step === 'number' ? state.items[at]?.[step] ?? -1 : -1;
      if (at >= 0) at = resolveLiveItem(state, at);
    }
    else {
      const child = state.instanceMap[at][state.template[at].childByKey[state.local[at]]?.get(String(step))?.[0] ?? -1] ?? -1;
      const live = child >= 0 ? findLiveTwin(state, child) : -1;
      at = live < 0 ? child : live;
    }
  }
  return at;
}

