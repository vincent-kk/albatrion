import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { ARRAY, OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { resolveLiveItem } from '../../../../../../structures/state/utils/selections/resolveLiveItem';
import { findLiveChild } from '../../../../../../structures/state/utils/address/findLiveChild';

/**
 * Resolve an absolute pointer to a live field by walking object keys and array indices from the root.
 * @param state - The state; reads kinds, liveness, array items and the template name index.
 * @param path - An absolute JSON pointer (`''` or `/` names the root); an array segment must be a canonical
 *   non-negative integer (no sign, padding or leading zero).
 * @returns The live occurrence's id, or null when no live field is at the pointer.
 */
export function findOccurrence(state: State, path: string): number | null {
  if (path === $.Root || path === $.Separator) return 0;
  if (path[0] !== $.Separator) return null;
  let id = 0;
  let from = 1;
  while (from <= path.length) {
    let to = path.indexOf($.Separator, from);
    if (to < 0) to = path.length;
    const segment = path.slice(from, to);
    const kind = state.kind[id];
    if (kind === OBJECT) {
      id = findLiveChild(state, id, segment);
      if (id < 0) return null;
    } else if (kind === ARRAY) {
      const anchor = state.items[id]![Number(segment)];
      const next =
        anchor === undefined ? undefined : resolveLiveItem(state, anchor);
      if (
        next === undefined ||
        String(Number(segment)) !== segment ||
        !state.live[next]
      )
        return null;
      id = next;
    } else return null;
    from = to + 1;
  }
  return id;
}
