import { isArray } from '@winglet/common-utils/filter';

import { keepTrimmedArray } from '../../../../../../foundations/utils/projection/keepTrimmedArray';
import type { FormerOutput } from '../../../../structures/state/types/formerOutput';
import type { State } from '../../../../structures/state/types/state';
import { projectOutput } from '../../../../structures/state/utils/readings/projectOutput';
import { isSameOutput } from '../../../../structures/state/utils/values/isSameOutput';
import { exposeOutput } from '../../utils/outputs/exposeOutput';
import { readShownOutput } from '../../utils/outputs/readShownOutput';
import { isFormerOutput } from './isFormerOutput';
import { readHeldPlace } from './keepOutput/readHeldPlace';
import { showsFormerRows } from './keepOutput/showsFormerRows';

/**
 * Give the output a container commits. An equal value is the same object for the field, for the output around it and
 * between inputs: a container that ends the input as it began keeps the object it published, and one that had none takes
 * the object that stands at its place. An array that trims its end keeps the object of what is left, and the array itself
 * where nothing is trimmed.
 * @param state - The state at commit, before it publishes; the twin of the container is current and the outputs below it are
 *   settled.
 * @param id - A live container, before the container around it is built.
 * @param former - What its twin held before the input, which tells what changed. An object that was published may have been
 *   edited by a consumer, so it is compared only where there was no twin.
 * @returns The object that stood there, or a new one.
 */
export function keepOutput(
  state: State,
  id: number,
  former: FormerOutput,
): unknown {
  const published = state.published[id];
  if (isFormerOutput(state, id, former)) return published;
  const value = exposeOutput(state, id);
  if (former.twin === null && isSameOutput(published, value)) return published;
  // Only the end an array leaves out can differ from here on.
  if (published !== undefined && !(isArray(value) && isArray(published)))
    return value;
  const output = projectOutput(state, id, value);
  const held =
    published === undefined
      ? readHeldPlace(state, id)
      : readShownOutput(published);
  if (held === output) return value;
  const isHeld =
    former.twin === null
      ? isSameOutput(held, output)
      : showsFormerRows(state, id, former, held === published, output);
  if (!isHeld) return value;
  if (output === value) return held;
  if (isArray(value) && isArray(held)) keepTrimmedArray(value, held);
  return value;
}
