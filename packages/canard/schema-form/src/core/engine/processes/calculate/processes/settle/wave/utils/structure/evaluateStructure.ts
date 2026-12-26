import { SELECTION } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { resolveSelection } from '../../../../../structures/state/utils/selections/resolveSelection';
import { enqueue } from '../../../utils/queue/enqueue';
import type { FormCopy } from '../entry/firstReading/copyForm';
import { decideBoundGate } from './decideBoundGate';
import { decideGate } from './decideGate';

/**
 * Decide every reached condition and selection from the values as the fields read them now. Nothing takes effect here:
 * a condition may read a field that the same decision hides, so the layout waits until all of them are decided.
 * @param state - The state after a publication; empties `heap`, fills `layoutQueue` and `selected`.
 * @param form - A copy the conditions read instead of the state. It shows their decisions as they are made, and what was
 *   decided on it is queued again for the state.
 * @returns Whether the layout step has something to do.
 */
export function evaluateStructure(state: State, form?: FormCopy): boolean {
  const reached: number[] = [];
  while (!state.work.heap.isEmpty()) {
    const id = state.work.heap.pop()!;
    reached.push(id);
    if (state.kind[id] === SELECTION) {
      proposeSelection(state, id);
      continue;
    }
    const gate = state.template[id].boundGates?.get(state.local[id]);
    if (gate) decideBoundGate(state, id, gate, form?.view ?? state);
    else decideGate(state, id, form?.view ?? state);
    if (form) form.solved[id] = state.solved[id];
  }
  // A condition reached from now on belongs to the next layout step.
  state.revision++;
  if (form) for (const id of reached) enqueue(state, id);
  if (state.work.layoutQueue.size > 0 || state.work.selected.size > 0)
    return true;
  state.work.former.clear();
  return false;
}
/** Hold the facts an address will have once every condition is decided. */
function proposeSelection(state: State, id: number): void {
  const plan = state.template[id].selections!.get(state.local[id])!;
  const field = state.instanceMap[id][plan.twins[0]];
  const facts = resolveSelection(state, id, plan);
  if (facts === (readSelection(state, field) ?? plan.initial)) return;
  state.work.selected.set(id, facts);
  state.work.layoutQueue.add(field);
}
