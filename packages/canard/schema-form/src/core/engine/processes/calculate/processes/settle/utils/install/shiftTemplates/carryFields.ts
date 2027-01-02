import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { readRegion } from '../../../../../structures/state/utils/address/readRegion';
import { findLayoutTwin } from '../../../../../structures/state/utils/selections/findLayoutTwin';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { expandPropertyRegion } from '../../instances/expandPropertyRegion';

/**
 * Note which fields of a row that moves into another template continue there, with what their rules observed last. A field
 * continues when the first layout step shows it in the new row (`settleFlips`), and one that step hides does not.
 * @param state - The state before the old row ends; the live fields of the row join `carriedMemories` and `formerSlots`. A recursive property that was
 *   open opens in the new row too, though it has no value, because its fields have to go on there.
 * @param previous - The old occurrence.
 * @param next - The occurrence at the same address in the new row.
 */
export function carryFields(
  state: State,
  previous: number,
  next: number,
): void {
  const live = resolveLiveItem(state, previous);
  if (!state.live[live]) return;
  const twin = findLayoutTwin(state, next, state.kind[live]);
  const entering = twin < 0 ? next : twin;
  const former = state.slot[live];
  state.work.carriedMemories.set(state.slot[next], {
    key: state.key[former],
    injectKey: state.injectKey[former],
  });
  state.work.formerSlots.set(state.slot[next], former);
  if (readRegion(state, live)) expandPropertyRegion(state, entering);
  if (state.kind[live] === ARRAY && state.kind[entering] === ARRAY) {
    const items = state.items[entering]!;
    state.items[live]!.forEach((item, index) => {
      if (items[index] !== undefined) carryFields(state, item, items[index]);
    });
  }
  if (state.kind[live] !== OBJECT || state.kind[entering] !== OBJECT) return;
  const named =
    state.contentTemplate[live].childByKey[state.contentLocal[live]]!;
  for (const [name, [local]] of state.contentTemplate[entering].childByKey[
    state.contentLocal[entering]
  ]!) {
    const child = named.get(name)?.[0];
    if (child !== undefined)
      carryFields(
        state,
        state.contentMap[live][child],
        state.contentMap[entering][local],
      );
  }
}
