import type {
  FormerOutput,
  Twin,
} from '../../../../structures/state/types/formerOutput';
import type { State } from '../../../../structures/state/types/state';
import { isSamePlace } from '../../utils/outputs/isSamePlace';
import { isSameTwin } from '../../utils/outputs/isSameTwin';

/**
 * Tell whether the output of a container ends an input as it began, whatever the waves made of it meanwhile. Only the
 * places that were patched are compared as long as the twin is the same one.
 * @param state - The state at commit; the outputs below the container are settled.
 * @param id - The container, whose twin is current.
 * @param former - What its twin held before the input. A twin that was replaced has its places back (`restoreFormerTwin`).
 * @returns Whether the published output still holds. False where there was no twin to compare with.
 */
export function isFormerOutput(
  state: State,
  id: number,
  { twin: before, places }: FormerOutput,
): boolean {
  const now = state.twin[id];
  if (before === null || now === null) return false;
  if (before !== now) return isSameTwin(state, id, before, now);
  for (const [place, value] of places ?? [])
    if (!isSamePlace(state, readChild(state, id, now, place), value, Reflect.get(now, place)))
      return false;
  return true;
}
/** Read an occurrence at a patched place. */
function readChild(
  state: State,
  id: number,
  twin: Twin,
  place: string | number,
): number {
  if (Array.isArray(twin)) return state.items[id]![Number(place)];
  const declared = state.template[id].childByKey[state.local[id]]!;
  return state.instanceMap[id][declared.get(String(place))![0]];
}
