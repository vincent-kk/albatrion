import type { State } from '../../../../../../structures/state/types/state';
import { CUT_BY_LIST, type Connection } from '../../../constants/connection';

/**
 * Note a container that does not go on with what stood at its address, for the end of the layout step (`settleCuts`).
 * @param state - The state before the value is stored; `cutContainers` gains the container.
 * @param id - The object or the list, which has a place that does not show.
 * @param value - What a rule gives it, combined with what is protected.
 * @param connection - What cuts it.
 */
export function noteCut(
  state: State,
  id: number,
  value: unknown,
  connection: Connection,
): void {
  state.work.cutContainers.set(id, value);
  if (connection === CUT_BY_LIST) state.work.listCutContainers.add(id);
}
