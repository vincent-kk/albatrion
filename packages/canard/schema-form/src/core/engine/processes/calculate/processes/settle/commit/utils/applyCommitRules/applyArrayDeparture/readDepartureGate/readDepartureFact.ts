import { GATE } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../../structures/state/types/state';
import { isWithin } from '../../../../../../../structures/state/utils/address/isWithin';
import { readPriorCell } from './readPriorCell';

/**
 * Read an external input from its published layout, with absence inside the new member.
 * @param state - The state still holding the preceding publications.
 * @param member - The outermost newly created member.
 * @param id - The input occurrence, when the declaration names one.
 * @param readGate - The decision reader for inputs that are gates.
 * @returns The input fact at the preceding publication.
 */
export function readDepartureFact(state: State, member: number, id: number | undefined, readGate: (id: number) => unknown): unknown {
  if (id === undefined) return undefined;
  if (state.kind[id] === GATE) return readGate(id);
  if (isWithin(state, state.instanceMap[id][0], member)) return undefined;
  const graph = state.template[id];
  const plan = graph.selections?.get(state.local[id]);
  if (!plan) return state.readView[id](state, id, state.published[id]);
  const field = plan.twins.find((twin) => readPriorCell(state, state.live, state.instanceMap[id][twin]));
  if (field === undefined) return undefined;
  const selected = state.instanceMap[id][field];
  return state.readView[selected](state, selected, state.published[selected]);
}
