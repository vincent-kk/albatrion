import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { holdRow } from '../../../utils/install/holdRow';
import { writeOwnKeys } from '../../../utils/install/writeOwnKeys';

/**
 * Let the container around a loaded address have its value while no field does, as it has it when it is loaded itself. The
 * conditions of the first step read the value there, and the step gives it to the field that appears (`releaseKey`) or
 * divides it by what applies then (`divideLoaded`, `holdOwnRow`).
 * @param state - The state after the data was stored below the address; journals the record or the row.
 * @param id - An occurrence at the address, in a container that shows.
 * @param value - The loaded value.
 */
export function holdLoaded(state: State, id: number, value: unknown): void {
  const container = state.parent[id];
  if (state.kind[container] === ARRAY) {
    holdRow(state, id, value);
    state.work.rows.add(id);
    return;
  }
  writeOwnKeys(state, container, [
    [state.template[id].key[state.local[id]], value],
  ]);
  state.work.loaded.add(container);
}
