import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../../structures/state/utils/selections/findLayoutTwin';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';

/**
 * Let the fields of a row that moves into another template continue there: they take no default and are not protected,
 * and what their rules observed last moves with them. It names the rule, so a formula or a handler that the new template
 * declares elsewhere still compares anew. A place without a formula or a handler forgets it, so that the rule of the old
 * place sees the field as a new one when the row returns.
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
  const former = state.slot[live];
  const graph = state.template[entering];
  const place = state.local[entering];
  if (graph.formula[place]) state.key[slot] = state.key[former];
  if (graph.injectionRules?.has(place))
    state.injectKey[slot] = state.injectKey[former];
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
