import type { State } from '../../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../../structures/state/utils/address/findLiveChild';
import { wasFieldName } from '../../../../utils/install/wasFieldName';

/**
 * Find the field that has a name of an object: the one a declaration in effect as the wave starts puts there, shown or
 * hidden. A piece that applies later in the wave does not take the name.
 * @param state - The form as the wave found it; read only.
 * @param id - The object, whose fields are laid out.
 * @param name - The name.
 * @returns The field that shows, else the first one at the name, or -1 when the object itself has the name.
 */
export function findNamedField(state: State, id: number, name: string): number {
  const declared = state.contentTemplate[id].childByKey[state.contentLocal[id]];
  const local = declared!.get(name)?.[0];
  const first = local === undefined ? -1 : state.contentMap[id][local];
  if (first < 0 || !wasFieldName(state, first)) return -1;
  const live = findLiveChild(state, id, name);
  return live < 0 ? first : live;
}
