import type { FormReading } from '../../../../../structures/state/types/formReading';
import { readOutput } from '../../../../../structures/state/utils/readings/readOutput';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';

/**
 * Read a resolved selection argument from its current owner.
 * @param state - The active Solve.
 * @param id - The resolved occurrence at the input address.
 * @param raw - Whether the condition reads the target's admitted source.
 * @returns The live address's raw or solved value.
 */
export function readGateFact(state: FormReading, id: number, raw: boolean): unknown {
  const graph = state.template[id];
  const field = graph.selections?.has(state.local[id]) ? findLiveTwin(state, id) : id;
  if (field < 0) return undefined;
  if (raw) return state.live[field] ? state.stored[state.slot[field]] : undefined;
  return readOutput(state, field);
}
