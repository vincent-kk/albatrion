import {
  ARRAY,
  OBJECT,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { InjectionState } from '../../../../structures/state/types/injectionState';
import type { State } from '../../../../structures/state/types/state';

/**
 * Note a change for the handlers, which read an output only when they have something to compare. The way up ends at the
 * first container that is noted already, because everything around it is noted with it.
 * @param state - The state of a form with handlers; read only.
 * @param injections - What the open input noted for them so far. `unseen` gains the containers around the change, and
 *   `trimmedLists` the lists among them whose end can hide a handler.
 * @param id - An occurrence whose place may have changed, or a container whose own shape may have.
 */
export function noteUnseen(
  state: State,
  injections: InjectionState,
  id: number,
): void {
  const unseen = injections.unseen!;
  const kind = state.kind[id];
  let child = id;
  let at = kind === OBJECT || kind === ARRAY ? id : state.parent[id];
  while (at >= 0) {
    const children = unseen.get(at);
    if (children !== undefined) {
      children.add(child);
      return;
    }
    unseen.set(at, new Set([child]));
    if (
      state.kind[at] === ARRAY &&
      state.template[at].injectionReach?.has(state.local[at])
    )
      injections.trimmedLists.add(at);
    child = at;
    at = state.parent[at];
  }
}
