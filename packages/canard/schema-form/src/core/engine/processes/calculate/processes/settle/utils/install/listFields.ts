import { VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';

/**
 * List the first occurrence of every field an object layout declares. A virtual group is left out: it holds no value.
 * @param state - The state; read only.
 * @param id - The object layout, which need not be the one that shows at its address.
 * @returns The fields in declaration order, shown or hidden.
 */
export function listFields(state: State, id: number): number[] {
  const map = state.contentMap[id];
  const fields: number[] = [];
  for (const [first] of state.contentTemplate[id].childByKey[
    state.contentLocal[id]
  ]!.values())
    if (state.kind[map[first]] !== VIRTUAL) fields.push(map[first]);
  return fields;
}
