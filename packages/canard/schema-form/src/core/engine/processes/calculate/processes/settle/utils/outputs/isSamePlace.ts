import { isSameValueZero } from '@winglet/common-utils/lib';

import {
  ARRAY,
  OBJECT,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { resolveLiveItem } from '../../../../structures/state/utils/selections/resolveLiveItem';
import { isSameOutput } from '../../../../structures/state/utils/values/isSameOutput';
import { readShownOutput } from './readShownOutput';

/**
 * Tell whether a place of a container shows the value it showed. A container that stood there and still does has compared
 * itself with its own copy and gives a new object only where it changed. The object it published can hold what a consumer
 * wrote since, so what that object holds is no evidence. Any other value is compared by what it holds, such as the value a
 * list has itself at a row whose field left.
 * @param state - The state, before the open input publishes. A container is known by the object it gave last, to consumers
 *   or, in the wave before, to the rules.
 * @param child - An occurrence at the place; undefined for a name no declaration has.
 * @param before - What the place showed.
 * @param now - What it shows.
 * @returns Whether both are the same value.
 */
export function isSamePlace(
  state: State,
  child: number | undefined,
  before: unknown,
  now: unknown,
): boolean {
  if (typeof before !== 'object' || before === null)
    return isSameValueZero(before, now);
  if (child === undefined) return isSameOutput(before, now);
  const live = resolveLiveItem(state, child);
  const kind = state.kind[live];
  if (!state.live[live] || (kind !== OBJECT && kind !== ARRAY))
    return isSameOutput(before, now);
  const published = state.published[live];
  const read = state.snapshot.solved[live];
  // A place shows the whole of an output, or a list without its end.
  const isOwnObject =
    before === published ||
    before === read ||
    before === readShownOutput(published) ||
    before === readShownOutput(read);
  return isOwnObject ? before === now : isSameOutput(before, now);
}
