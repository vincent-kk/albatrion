import type { State } from '../../../../structures/state/types/state';
import { wasFieldName } from './wasFieldName';

/**
 * Tell whether a key of an object was the name of a field as the wave started (`wasFieldName`).
 * @param state - The state; the snapshot has the form the rules of the wave read.
 * @param id - The object.
 * @param key - Any name.
 */
export function wasFieldKey(state: State, id: number, key: string): boolean {
  const local =
    state.contentTemplate[id].childByKey[state.contentLocal[id]]!.get(
      key,
    )?.[0];
  return (
    local !== undefined && wasFieldName(state, state.contentMap[id][local])
  );
}
