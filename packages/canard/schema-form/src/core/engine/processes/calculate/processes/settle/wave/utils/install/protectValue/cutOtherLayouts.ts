import {
  ARRAY,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../../../structures/state/utils/selections/findLayoutTwin';
import type { Standing } from '../../../types/standing';
import { CUT_BY_LIST } from '../../../constants/connection';
import { findWaitingList } from '../../structure/findWaitingList';
import { isCut } from './isCut';
import { noteCut } from './noteCut';

/** The kinds whose fields or rows an address keeps while it shows another type. */
const CONTAINER_KINDS = [OBJECT, ARRAY] as const;

/**
 * Note the object and the list of an address that shows another type, where what stood there does not go on. All their fields and rows are
 * hidden. A list that waits to show (`findWaitingList`) has its rows already, so another value gives it anew as it does a list that shows.
 * @param state - The state before the value is stored; `cutContainers` gains the layouts.
 * @param id - A live field.
 * @param value - The proposal for the field.
 * @param standing - What the writes above the field left of what stood there.
 * @param kept - The proposal combined with what is protected.
 */
export function cutOtherLayouts(
  state: State,
  id: number,
  value: unknown,
  standing: Standing,
  kept: unknown,
): void {
  if (!isCut(state, id, value, standing)) return;
  const waiting = findWaitingList(state, id);
  for (const kind of CONTAINER_KINDS) {
    const layout = findLayoutTwin(state, id, kind);
    if (layout >= 0 && layout !== id)
      noteCut(
        state,
        layout,
        kept,
        layout === waiting ? CUT_BY_LIST : standing.connection,
      );
  }
}
