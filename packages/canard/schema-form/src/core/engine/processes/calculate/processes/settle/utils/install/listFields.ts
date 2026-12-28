import { VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';

/**
 * List the first occurrence of every field an object layout declares. A virtual group is left out: it holds no value.
 * @param state - The state; read only.
 * @param id - An occurrence at the address of the object.
 * @param local - The layout, when another one shows at the address.
 * @returns The fields in declaration order, shown or hidden.
 */
export function listFields(
  state: State,
  id: number,
  local: number = state.local[id],
): number[] {
  const object = state.instanceMap[id][local];
  const map = state.contentMap[object];
  const fields: number[] = [];
  for (const [first] of state.contentTemplate[object].childByKey[
    state.contentLocal[object]
  ]!.values())
    if (state.kind[map[first]] !== VIRTUAL) fields.push(map[first]);
  return fields;
}
