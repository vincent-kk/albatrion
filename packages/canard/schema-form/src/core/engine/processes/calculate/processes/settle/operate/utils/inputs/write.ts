import { commit } from '../../../commit';
import { CYCLIC } from '../../../../../structures/state/constants/cyclic';
import { LEAF, VIRTUAL } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { installAt } from '../../../utils/install/installAt';
import { settle } from '../settle';
import { beginOperation } from '../writes/beginOperation';
import { copyInput } from '../writes/copyInput';
import { isDroppedWrite } from '../writes/isDroppedWrite';
import { writeGroup } from '../writes/writeGroup';

/**
 * Write a value at an occurrence as one operation that is settled and committed. The input is copied once on entry
 * (each own key read once). A write that changes nothing the field
 * holds is dropped without an operation (`isDroppedWrite`); a virtual group is written member by member.
 * @param state - The mounted state; sets `state.refusedInput` to whether the input was refused as cyclic.
 * @param id - A live occurrence: a leaf, a container or a virtual group.
 * @param value - A value as the caller supplied it, copied on entry here. A container that is its own ancestor
 * along recognized edges (arrays, plain objects) refuses the entire input and keeps the prior sources.
 */
export function write(state: State, id: number, value: unknown) {
  const copied = copyInput(state, id, value, []);
  state.refusedInput = copied === CYCLIC;
  if (state.refusedInput) return;
  value = copied;
  if (state.kind[id] === VIRTUAL) return writeGroup(state, id, value);
  const whole = state.kind[id] !== LEAF;
  if (isDroppedWrite(state, id, value)) return;
  beginOperation(state);
  // A child write creates its object ancestors' containers (installAt's createContainers).
  installAt(state, id, value, whole);
  state.installMark = state.journalKind.length;
  settle(state);
  commit(state);
}
