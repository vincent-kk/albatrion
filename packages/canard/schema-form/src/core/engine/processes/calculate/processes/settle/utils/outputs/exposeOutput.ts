import { isArray } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import type { TwinColumn } from '../../../../structures/state/types/formerOutput';
import type { State } from '../../../../structures/state/types/state';
import { buildOutput } from '../../../../structures/state/utils/readings/buildOutput';
import { OUTPUT_COLUMNS } from '../../constants/outputColumns';

/**
 * Make the value others get for the output of a container, once its twin is current (`repairOutput`): a copy, so the twin
 * never leaves the engine and an edit of what left it never reaches the twin. The names that show are copied one by one in
 * their order: a twin of many names is a dictionary to the engine, which a spread copies four times as slowly.
 * @param state - The state; read only.
 * @param id - A container.
 * @param column - Which twin.
 * @returns A new array or object, or the output itself where the container keeps no twin; undefined for one that is not live.
 */
export function exposeOutput(
  state: State,
  id: number,
  column: TwinColumn,
): unknown {
  const twin = state[column][id];
  if (isArray(twin)) return twin.slice();
  if (twin !== null) {
    const output: Record<string, unknown> = {};
    for (const name of Object.keys(twin))
      setDataProperty(output, name, twin[name]);
    return output;
  }
  return state.live[id]
    ? buildOutput(state, id, false, state[OUTPUT_COLUMNS[column]])
    : undefined;
}
