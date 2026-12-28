import type { State } from '../../../../structures/state/types/state';
import { buildOutput } from '../../../../structures/state/utils/readings/buildOutput';
import { copyTwin } from './copyTwin';

/**
 * Make the value readers and consumers get for the output of a container, once its twin is current (`repairOutput`).
 * @param state - The state; read only.
 * @param id - A container.
 * @returns A copy of its twin, or the output itself where it keeps none; undefined for one that is not live.
 */
export function exposeOutput(state: State, id: number): unknown {
  const twin = state.twin[id];
  if (twin !== null) return copyTwin(twin);
  return state.live[id] ? buildOutput(state, id) : undefined;
}
