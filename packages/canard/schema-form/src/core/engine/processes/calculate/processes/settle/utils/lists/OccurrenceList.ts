import type { State } from '../../../../structures/state/types/state';
import type { WorkList } from '../../../../structures/state/types/workList';

/** The occurrences a step of the settlement has to handle (`WorkList`). */
export class OccurrenceList extends Set<number> implements WorkList {
  /** Take the entries that match off and handle each at its turn. */
  takeEach<Context>(
    state: State,
    handle: (state: State, id: number, context: Context) => void,
    context: Context,
    matches?: (id: number) => boolean,
  ): void {
    const { ended } = state.work;
    for (const id of this) {
      const hasEnded = ended.has(id);
      if (!hasEnded && matches && !matches(id)) continue;
      this.delete(id);
      if (!hasEnded) handle(state, id, context);
    }
  }

  /** Take every entry off and handle each at its turn, an outer one first. */
  takeByDepth<Context>(
    state: State,
    handle: (state: State, id: number, context: Context) => void,
    context: Context,
  ): void {
    const { depth } = state;
    const { ended } = state.work;
    const ids = [...this];
    this.clear();
    // The sort keeps the order of the entries of one depth, and most lists are in order already.
    if (ids.some((id, index) => depth[id] < depth[ids[index - 1]]))
      ids.sort((left, right) => depth[left] - depth[right]);
    // An outer entry can end a row that waits for its turn.
    for (const id of ids) if (!ended.has(id)) handle(state, id, context);
  }

  /** Show each entry and leave it in the list. */
  showEach<Context>(
    state: State,
    read: (state: State, id: number, context: Context) => void,
    context: Context,
  ): void {
    const { ended } = state.work;
    for (const id of this) if (!ended.has(id)) read(state, id, context);
  }
}
