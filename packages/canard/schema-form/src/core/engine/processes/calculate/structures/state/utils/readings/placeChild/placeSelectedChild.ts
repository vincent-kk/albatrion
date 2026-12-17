import type { State } from '../../../types/state';
import { resolveLiveItem } from '../../selections/resolveLiveItem';

/** Resolve the attached child layout before applying its own placement. */
export function placeSelectedChild(state: State, child: number, read?: (child: number) => unknown): unknown {
  const live = resolveLiveItem(state, child);
  return state.template[live].placeResolvedChild![state.local[live]](state, live, read);
}
