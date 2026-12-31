import { VIRTUAL } from '../../../../../structures/graph/constants/occurrenceKinds';
import { CYCLIC } from '../../../../../structures/state/constants/cyclic';
import type { State } from '../../../../../structures/state/types/state';
import { commit } from '../../../commit';
import { settleWaves } from '../../../wave';
import { installAt } from '../../../utils/install/installAt';
import { keepKeyOrder } from '../../../utils/install/keepKeyOrder';
import { beginOperation } from '../writes/beginOperation';
import { copyInput } from '../writes/copyInput';
import { isDroppedWrite } from '../writes/isDroppedWrite';
import { writeGroup } from '../writes/writeGroup';

/**
 * Write a value at an occurrence as one operation that is settled and committed. The input is copied once on entry
 * (each own key read once). A write that changes nothing the field
 * holds is dropped without an operation (`isDroppedWrite`); a virtual group is written member by member.
 * @param state - The mounted state; sets `state.hasRefusedInput` to whether the input was refused as cyclic.
 * @param id - A live occurrence: a leaf, a container or a virtual group.
 * @param value - A value as the caller supplied it, copied on entry here. A container that is its own ancestor
 * along recognized edges (arrays, plain objects) refuses the entire input and keeps the prior sources.
 */
export function write(state: State, id: number, value: unknown) {
  const copied = copyInput(state, id, value, []);
  state.hasRefusedInput = copied === CYCLIC;
  if (state.hasRefusedInput) return;
  value = copied;
  if (state.kind[id] === VIRTUAL) return writeGroup(state, id, value);
  if (isDroppedWrite(state, id, value)) return;
  value = keepKeyOrder(state, id, value);
  beginOperation(state);
  // A child write creates its object ancestors' containers (installAt's createContainers).
  installAt(state, id, value, 'input');
  settleWaves(state);
  commit(state);
}
