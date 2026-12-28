import { isArray } from '@winglet/common-utils/filter';

import type { FormerOutput } from '../../../../../structures/state/types/formerOutput';
import type { State } from '../../../../../structures/state/types/state';
import { isSamePlace } from '../../../utils/outputs/isSamePlace';
import { readFormerEnd } from '../../../utils/outputs/readFormerEnd';

/**
 * Tell whether an array shows the rows it showed before the input, whatever changed in an end that is left out.
 * @param state - The state at commit, before it publishes.
 * @param id - The array.
 * @param former - What its twin held before the input.
 * @param wasWhole - Whether it showed its end, too.
 * @param output - The rows it shows now.
 * @returns Whether they are as many and each is the same.
 */
export function showsFormerRows(
  state: State,
  id: number,
  former: FormerOutput,
  wasWhole: boolean,
  output: unknown,
): boolean {
  const { twin, places } = former;
  if (!isArray(twin) || !isArray(output)) return false;
  const end = wasWhole ? twin.length : readFormerEnd(former);
  if (end !== output.length) return false;
  const isSameRow = (before: unknown, position: number): boolean =>
    isSamePlace(
      state,
      state.items[id]![position],
      before,
      output[position],
      'twin',
    );
  if (state.twin[id] !== twin)
    return output.every((_, position) => isSameRow(twin[position], position));
  for (const [place, before] of places ?? [])
    if (Number(place) < end && !isSameRow(before, Number(place))) return false;
  return true;
}
