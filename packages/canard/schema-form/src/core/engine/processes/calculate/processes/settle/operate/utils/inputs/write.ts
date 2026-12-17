import { commit } from '../../../commit';
import { CYCLIC } from '../../../../../structures/state/constants/cyclic';
import { LEAF, VIRTUAL } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { installAt } from '../../../utils/install/installAt';
import { isMisfit } from '../../../../../structures/state/utils/readings/isMisfit';
import { readKeptValue } from '../../../../../structures/state/utils/readings/readKeptValue';
import { readOutput } from '../../../../../structures/state/utils/readings/readOutput';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';
import { settle } from '../settle';
import { beginOperation } from '../writes/beginOperation';
import { copyInput } from '../writes/copyInput';
import { writeGroup } from '../writes/writeGroup';

/**
 * Write a value at an occurrence as one operation that is settled and committed. The input is copied once on entry
 * (MODEL 63, 65; each own key read once). A write equal to the working value at a target that is not misfit is
 * dropped without an operation; a virtual group is written member by member.
 * @param state - The mounted state; sets `state.refusedInput` to whether the input was refused as cyclic.
 * @param id - A live occurrence: a leaf, a container or a virtual group.
 * @param value - A value as the caller supplied it, copied on entry here. A container that is its own ancestor
 * along recognized edges (arrays, plain objects) refuses the entire input and keeps the prior sources (MODEL 65).
 * @param manual - Whether automatic writes (formulas, defaults, injections) are held off for this operation.
 */
export function write(state: State, id: number, value: unknown, manual = false) {
  const copied = copyInput(state, id, value, []);
  state.refusedInput = copied === CYCLIC;
  if (state.refusedInput) return;
  value = copied;
  if (state.kind[id] === VIRTUAL) return writeGroup(state, id, value, manual);
  const whole = state.kind[id] !== LEAF;
  // A write structurally equal to the working value at a target that is not misfit is dropped, and a step whose
  // writes were all dropped opens no further step (MODEL lines 276 and 283).
  state.error = null;
  // The working value is the value at the path in the form's output: an empty container that `omitEmpty`
  // omits from its parent object reads ⊥ there (MODEL lines 140 and 274). A verb can compare a retained item.
  const before = state.graph.contractGates && !state.live[id]
    ? readKeptValue(state, id)
    : readOutput(state, id);
  if (isDeepSame(value, before) && !isMisfit(state, id)) return;
  beginOperation(state);
  state.manual = manual;
  // A child write creates its object ancestors' containers (installAt's createContainers).
  installAt(state, id, value, whole);
  state.installMark = state.journalKind.length;
  settle(state);
  commit(state);
  state.manual = false;
}
