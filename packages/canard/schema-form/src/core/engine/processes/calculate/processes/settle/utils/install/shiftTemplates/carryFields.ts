import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../../structures/state/utils/selections/findLayoutTwin';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';

/** An observation no formula repeats: the rule at the new position is another one and compares anew. */
const FORMER_RULE: readonly unknown[] = [Symbol('former rule')];

/**
 * Let the fields of a row that moves into another template continue there: they take no default and are not protected,
 * and their new rules know that the fields were observed before.
 * @param state - The state before the old row ends; the live addresses of the row join `carried`.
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
  const slot = state.slot[next];
  const twin = findLayoutTwin(state, next, state.kind[live]);
  const entering = twin < 0 ? next : twin;
  state.work.carried.add(slot);
  if (state.key[state.slot[live]]) state.key[slot] = FORMER_RULE.slice();
  if (state.kind[live] === ARRAY && state.kind[entering] === ARRAY) {
    const items = state.items[entering]!;
    state.items[live]!.forEach((item, index) => {
      if (items[index] !== undefined) carryFields(state, item, items[index]);
    });
  }
  if (state.kind[live] !== OBJECT || state.kind[entering] !== OBJECT) return;
  const named = state.template[live].childByKey[state.local[live]]!;
  for (const [name, [local]] of state.template[entering].childByKey[
    state.local[entering]
  ]!) {
    const child = named.get(name)?.[0];
    if (child !== undefined)
      carryFields(
        state,
        state.instanceMap[live][child],
        state.instanceMap[entering][local],
      );
  }
}
