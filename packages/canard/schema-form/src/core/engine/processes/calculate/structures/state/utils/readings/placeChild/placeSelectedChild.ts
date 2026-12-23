import type { FormReading } from '../../../types/formReading';
import { resolveLiveItem } from '../../selections/resolveLiveItem';

/** Resolve the attached child layout before applying its own placement. */
export function placeSelectedChild(state: FormReading, child: number, read?: (child: number) => unknown): unknown {
  const live = resolveLiveItem(state, child);
  return state.template[live].placeResolvedChild![state.local[live]](state, live, read);
}
