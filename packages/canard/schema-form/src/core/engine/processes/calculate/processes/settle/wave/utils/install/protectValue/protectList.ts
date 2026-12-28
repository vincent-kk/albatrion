import { EMPTY_LIST } from '../../../../../../structures/state/constants/empty';
import type { State } from '../../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../../structures/state/utils/readings/isReservedName';
import { resolveLiveItem } from '../../../../../../structures/state/utils/selections/resolveLiveItem';
import {
  CUT,
  CUT_BY_LIST,
  type Connection,
} from '../../../constants/connection';
import type { Proposal } from '../../../types/proposal';
import type { Protect } from '../../../types/protect';
import { readHeldRecord } from '../../../../utils/install/readHeldRecord';
import { joinHeld } from '../joinHeld';

/**
 * Keep the protected rows of an array, and its length when the array itself is protected. Without that, the proposal
 * decides the length, but no protected row is cut off. A rule always gives a list anew, so its rows go on as fields while
 * what is hidden in them ends, unless the list is protected.
 * @param state - The state; reads the items and `heldAt`.
 * @param id - A live array.
 * @param value - The proposal.
 * @param fresh - The objects of the proposal that replace nothing.
 * @param connection - How the container around the list relates to what stood there.
 * @param protect - Applied to each row and its proposed value.
 * @returns The value to install.
 */
export function protectList(
  state: State,
  id: number,
  value: unknown,
  fresh: Proposal['fresh'] | undefined,
  connection: Connection,
  protect: Protect,
): unknown {
  const slot = state.slot[id];
  const isHeld = state.heldAt[slot] === state.operation;
  const isCut = !isHeld || connection === CUT_BY_LIST;
  if (isHeld && state.stored[slot] === null) return null;
  const proposed: readonly unknown[] = Array.isArray(value) ? value : [];
  const items = state.items[id]!;
  const count = state.members[id];
  const rows: unknown[] = [];
  let needed = proposed.length;
  // A row without a field is the list's own, and the list brought what is protected there. The record can have names of
  // fields in it, so a row whose field is still to appear takes the proposal alone, and its own original comes first.
  const held = readHeldRecord(state, slot);
  const brought: readonly unknown[] = Array.isArray(held) ? held : EMPTY_LIST;
  let isChanged = isHeld && count !== proposed.length;
  for (let index = 0; index < count; index++) {
    const item = resolveLiveItem(state, items[index]);
    if (isCut && !state.live[item] && !state.template[item].isUndeclared)
      state.work.severed.add(item);
    const row = state.live[item]
      ? protect(state, item, proposed[index], fresh, isCut ? CUT_BY_LIST : CUT)
      : isReservedName(state, item)
        ? proposed[index]
        : joinHeld(brought[index], proposed[index]);
    rows.push(row);
    if (row === proposed[index]) continue;
    isChanged = true;
    needed = Math.max(needed, index + 1);
  }
  if (!isChanged) return isHeld ? proposed : value;
  const length = isHeld ? count : needed;
  return Array.from({ length }, (_, index) =>
    index < count ? rows[index] : proposed[index],
  );
}
