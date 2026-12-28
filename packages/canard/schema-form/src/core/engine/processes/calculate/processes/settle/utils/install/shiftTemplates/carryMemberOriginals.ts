import { ARRAY, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';

/**
 * Carry originals from a moved item into a new tuple template: the one of the item itself, and those of the matching
 * addresses below it where the node type survives.
 * @param state - The state whose two template instances still hold their sources.
 * @param previous - The old occurrence at the moved address.
 * @param entering - Its occurrence under the destination template.
 */
export function carryMemberOriginals(state: State, previous: number, entering: number): void {
  const old = state.contentTemplate[previous];
  const next = state.contentTemplate[entering];
  const from = state.contentLocal[previous];
  const to = state.contentLocal[entering];
  state.original[entering] = state.original[previous];
  if (state.template[previous].ntype[state.local[previous]] !== state.template[entering].ntype[state.local[entering]]) return;
  if (state.kind[entering] === ARRAY) {
    const before = state.items[previous]!;
    const after = state.items[entering]!;
    const limit = Math.min(state.members[previous], state.members[entering]);
    for (let index = 0; index < limit; index++) carryMemberOriginals(state, before[index], after[index]);
  } else if (state.kind[entering] === OBJECT) {
    const before = state.contentMap[previous];
    const after = state.contentMap[entering];
    for (const child of next.children[to]) {
      const oldChild = old.childByKey[from]!.get(next.key[child])?.[0];
      if (oldChild !== undefined) carryMemberOriginals(state, before[oldChild], after[child]);
    }
  }
}
