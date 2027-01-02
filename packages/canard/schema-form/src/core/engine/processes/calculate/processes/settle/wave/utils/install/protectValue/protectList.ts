import { isArray } from '@winglet/common-utils/filter';

import type { State } from '../../../../../../structures/state/types/state';
import { resolveLiveItem } from '../../../../../../structures/state/utils/selections/resolveLiveItem';
import { wasFieldName } from '../../../../utils/install/wasFieldName';
import { CUT, CUT_BY_LIST } from '../../../constants/connection';
import type { Protect } from '../../../types/protect';
import type { Standing } from '../../../types/standing';
import { joinHeld } from '../joinHeld';
import { isCut } from './isCut';
import { noteCut } from './noteCut';

/**
 * Keep the protected rows of an array, and its length when the array itself is protected. Without that, the proposal
 * decides the length, but no protected row is cut off. A rule always gives a list anew, so its rows go on as fields while
 * what is hidden in them ends, unless the list is protected.
 * @param state - The state; reads the items and `heldAt`. `cutContainers` gains a list that does not go on and has a row, or is about to
 *   get one, that does not show.
 * @param id - A live array.
 * @param value - The proposal.
 * @param standing - What the writes above the list left of what stood there.
 * @param protect - Applied to each row and its proposed value.
 * @returns The value to install.
 */
export function protectList(
  state: State,
  id: number,
  value: unknown,
  standing: Standing,
  protect: Protect,
): unknown {
  const slot = state.slot[id];
  const isHeld = state.heldAt[slot] === state.operation;
  const isListCut = isCut(state, id, value, standing);
  const below: Standing = {
    fresh: standing.fresh,
    connection: isListCut ? CUT_BY_LIST : CUT,
  };
  const proposed: readonly unknown[] = isArray(value) ? value : [];
  const items = state.items[id]!;
  const count = state.members[id];
  const rows: unknown[] = [];
  let needed = proposed.length;
  let isChanged = isHeld && count !== proposed.length;
  let hasHidden = proposed.length > count;
  // Rows left past the value show once more before they end, and a longer value reaches them.
  const reached = isHeld
    ? count
    : Math.max(count, Math.min(items.length, proposed.length));
  for (let index = 0; index < reached; index++) {
    const item = resolveLiveItem(state, items[index]);
    hasHidden ||= !state.live[item];
    const row = state.live[item]
      ? protect(state, item, proposed[index], below)
      : isHeld && !wasFieldName(state, item)
        ? joinHeld(state.ownRows[state.slot[item]], proposed[index])
        : proposed[index];
    rows.push(row);
    if (row === proposed[index]) continue;
    isChanged = true;
    needed = Math.max(needed, index + 1);
  }
  const length = isHeld ? count : needed;
  const kept = isChanged
    ? Array.from({ length }, (_, index) =>
        index < reached ? rows[index] : proposed[index],
      )
    : isHeld
      ? proposed
      : value;
  if (isListCut && hasHidden) noteCut(state, id, kept, CUT_BY_LIST);
  return kept;
}
